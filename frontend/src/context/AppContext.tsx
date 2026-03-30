import React, { createContext, useCallback, useContext, useReducer, useRef } from "react";
import { Socket } from "@heroiclabs/nakama-js";
import { nakamaService } from "../nakama/NakamaService";
import { OpCodes } from "../nakama/config";
import { Screen, GameState, Marker, Cell } from "../types/game";

// ─── State ────────────────────────────────────────────────────────────────────
interface AppState {
  screen: Screen;
  game: GameState;
  error: string | null;
  loading: boolean;
}

const initialGameState: GameState = {
  board: Array(9).fill(null),
  turnMover: "X",
  winner: null,
  status: "waiting",
  myMarker: null,
  matchId: null,
  roomCode: null,
};

const initialState: AppState = {
  screen: "lobby",
  game: initialGameState,
  error: null,
  loading: false,
};

// ─── Actions ──────────────────────────────────────────────────────────────────
type Action =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "SET_SCREEN"; payload: Screen }
  | { type: "GAME_START"; payload: { myMarker: Marker; matchId: string; roomCode: string } }
  | { type: "UPDATE_MY_MARKER"; payload: Marker }
  | { type: "BOARD_UPDATE"; payload: { board: Cell[]; turnMover: Marker } }
  | { type: "GAME_OVER"; payload: { winner: Marker | "DRAW" } }
  | { type: "RESET" };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload };
    case "SET_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "SET_SCREEN":
      return { ...state, screen: action.payload };
    case "GAME_START":
      return {
        ...state,
        screen: "game",
        loading: false,
        error: null,
        game: {
          ...initialGameState,
          status: "waiting",
          myMarker: action.payload.myMarker,
          matchId: action.payload.matchId,
          roomCode: action.payload.roomCode,
        },
      };
    case "UPDATE_MY_MARKER":
      return { ...state, game: { ...state.game, myMarker: action.payload } };
    case "BOARD_UPDATE":
      return {
        ...state,
        game: {
          ...state.game,
          board: action.payload.board,
          turnMover: action.payload.turnMover,
          status: "playing",
        },
      };
    case "GAME_OVER":
      return {
        ...state,
        screen: "winner",
        game: {
          ...state.game,
          winner: action.payload.winner,
          status: "game_over",
        },
      };
    case "RESET":
      return { ...initialState };
    default:
      return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────
interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  findRandomMatch: () => Promise<void>;
  createPrivateRoom: () => Promise<string>;
  joinPrivateRoom: (code: string) => Promise<void>;
  makeMove: (index: number) => void;
  resetGame: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────
export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const socketRef = useRef<Socket | null>(null);
  const myMarkerRef = useRef<Marker | null>(null);
  const localSessionIdRef = useRef<string | null>(null);

  const setupSocket = useCallback(async () => {
    const socket = await nakamaService.connectSocket();
    socketRef.current = socket;

    socket.onmatchdata = (matchData) => {
      const opCode = matchData.op_code;
      const decoded = new TextDecoder().decode(matchData.data as unknown as ArrayBuffer);
      const data = JSON.parse(decoded);

      if (opCode === OpCodes.GAME_START) {
        // The server broadcasts GAME_START when 2 players join.
        // Use the players map to determine the actual marker for this client.
        const sessionId = localSessionIdRef.current;
        if (sessionId && data.players?.[sessionId]) {
          const actualMarker = data.players[sessionId].marker as Marker;
          myMarkerRef.current = actualMarker;
          dispatch({ type: "UPDATE_MY_MARKER", payload: actualMarker });
        }
        dispatch({ type: "BOARD_UPDATE", payload: { board: data.board, turnMover: data.turnMover } });
      } else if (opCode === OpCodes.BOARD_UPDATE) {
        dispatch({ type: "BOARD_UPDATE", payload: { board: data.board, turnMover: data.turnMover } });
      } else if (opCode === OpCodes.GAME_OVER) {
        dispatch({ type: "GAME_OVER", payload: { winner: data.winner } });
      }
    };

    socket.ondisconnect = () => {
      dispatch({ type: "SET_ERROR", payload: "Disconnected from server." });
    };

    return socket;
  }, []);

  const joinMatch = useCallback(
    async (matchData: { matchId?: string; token?: string }, myMarker: Marker, roomCode: string) => {
      if (!socketRef.current) throw new Error("Socket not connected");
      
      const { matchId, token } = matchData;
      const joinedMatch = await socketRef.current.joinMatch(matchId, token);
      
      myMarkerRef.current = myMarker;
      localSessionIdRef.current = (joinedMatch as any).self?.session_id ?? null;
      const actualMatchId = joinedMatch.match_id;
      dispatch({ type: "GAME_START", payload: { myMarker, matchId: actualMatchId, roomCode } });
    },
    []
  );

  const findRandomMatch = useCallback(async () => {
    try {
      dispatch({ type: "SET_LOADING", payload: true });
      dispatch({ type: "SET_SCREEN", payload: "matchmaking" });

      await nakamaService.authenticate();
      await setupSocket();

      // Wait for matchmaker to pair us
      const matchData = await nakamaService.findOrCreateMatchmaker();

      if (!matchData.matchId && !matchData.token) {
        throw new Error("Matchmaking failed: No match ID or token returned");
      }

      // Marker assignment is determined by join order on the server.
      // We optimistically set X; corrected by server GAME_START broadcast.
      const myMarker: Marker = "X";
      const displayCode = matchData.matchId ? matchData.matchId.substring(0, 8).toUpperCase() : "MATCHING";
      await joinMatch(matchData, myMarker, displayCode);
    } catch (err: any) {
      dispatch({ type: "SET_ERROR", payload: err?.message || "Failed to find match" });
      dispatch({ type: "SET_SCREEN", payload: "lobby" });
    }
  }, [setupSocket, joinMatch]);

  const createPrivateRoom = useCallback(async (): Promise<string> => {
    try {
      dispatch({ type: "SET_LOADING", payload: true });
      await nakamaService.authenticate();
      await setupSocket();

      const { matchId, roomCode } = await nakamaService.createMatch();
      const myMarker: Marker = "X";
      await joinMatch({ matchId }, myMarker, roomCode);
      return roomCode;
    } catch (err: any) {
      dispatch({ type: "SET_ERROR", payload: err?.message || "Failed to create room" });
      dispatch({ type: "SET_SCREEN", payload: "lobby" });
      return "";
    }
  }, [setupSocket, joinMatch]);

  const joinPrivateRoom = useCallback(async (code: string) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true });
      await nakamaService.authenticate();
      await setupSocket();
      
      const matchId = await nakamaService.joinMatchByCode(code);
      await joinMatch({ matchId }, "O", code.toUpperCase());
    } catch (err: any) {
      dispatch({ type: "SET_ERROR", payload: err?.message || "Failed to join room. Check the room code." });
      dispatch({ type: "SET_SCREEN", payload: "lobby" });
    }
  }, [setupSocket, joinMatch]);

  const makeMove = useCallback((index: number) => {
    const socket = socketRef.current;
    const matchId = state.game.matchId;
    if (!socket || !matchId) return;

    const data = JSON.stringify({ index });
    const encoded = new TextEncoder().encode(data);
    socket.sendMatchState(matchId, OpCodes.MOVE_MADE, encoded);
  }, [state.game.matchId]);

  const resetGame = useCallback(() => {
    socketRef.current?.disconnect(false);
    socketRef.current = null;
    myMarkerRef.current = null;
    dispatch({ type: "RESET" });
  }, []);

  return (
    <AppContext.Provider value={{ state, dispatch, findRandomMatch, createPrivateRoom, joinPrivateRoom, makeMove, resetGame }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
};
