export type Marker = "X" | "O";
export type Cell = Marker | null;

export type GameStatus = "waiting" | "playing" | "game_over";

export interface GameState {
  board: Cell[];
  turnMover: Marker;
  winner: Marker | "DRAW" | null;
  status: GameStatus;
  myMarker: Marker | null;
  matchId: string | null;
  roomCode: string | null;
}

export type Screen = "lobby" | "matchmaking" | "game" | "winner";
