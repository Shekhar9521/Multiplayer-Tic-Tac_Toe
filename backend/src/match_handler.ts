enum OpCodes {
    BOARD_UPDATE = 1,
    MOVE_MADE = 2,
    GAME_OVER = 3,
    GAME_START = 4,
}

interface MatchState {
    board: (string | null)[];
    players: { [sessionId: string]: { presence: nkruntime.Presence, marker: string } };
    turnMover: string | null; // The marker ('X' or 'O') of whose turn it is
    winner: string | null; // The marker of the winner, or 'DRAW'
    isGameOver: boolean;
    presences: nkruntime.Presence[]; // the order determined X vs O
}

export function matchInit(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, params: {[key: string]: string}): { state: MatchState; tickRate: number; label: string } {
    logger.debug('Match %s initialized.', ctx.matchId);
    
    // Generate a short room code for private matches
    let label = (params && params.label) || "";
    if (!label && params && params.type === "private") {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No O, 0, I, 1 to avoid confusion
        for (let i = 0; i < 6; i++) {
            label += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    }

    let state: MatchState = {
        board: Array(9).fill(null),
        players: {},
        turnMover: 'X', // X always starts
        winner: null,
        isGameOver: false,
        presences: [],
    };
    
    return {
        state,
        tickRate: 1, // 1 tick per second is enough since it's turn-based and driven by inputs
        label // Shared room code if private
    };
}

export function matchJoinAttempt(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, presence: nkruntime.Presence, metadata: {[key: string]: any }): { state: MatchState; accept: boolean; rejectMessage?: string | undefined } {
    if (state.presences.length >= 2) {
        return { state, accept: false, rejectMessage: 'Match is full' };
    }
    return { state, accept: true };
}

export function matchJoin(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, presences: nkruntime.Presence[]): { state: MatchState } | null {
    logger.debug('Players joined. Total: %d', state.presences.length + presences.length);

    for (const presence of presences) {
        if (state.presences.length >= 2) break;
        
        state.presences.push(presence);
        
        // Assign marker
        const marker = state.presences.length === 1 ? 'X' : 'O';
        state.players[presence.sessionId] = { presence, marker };
    }

    // If 2 players, start game
    if (state.presences.length === 2 && !state.isGameOver) {
        dispatcher.broadcastMessage(OpCodes.GAME_START, JSON.stringify({ board: state.board, turnMover: state.turnMover, players: state.players }));
    }

    return { state };
}

export function matchLeave(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, presences: nkruntime.Presence[]): { state: MatchState } | null {
    for (const presence of presences) {
        const player = state.players[presence.sessionId];
        if (player) {
            logger.debug('Player left: %s', presence.userId);
            state.presences = state.presences.filter(p => p.sessionId !== presence.sessionId);
            delete state.players[presence.sessionId];

            // If game was running, the other player wins by default
            if (!state.isGameOver && state.presences.length > 0) {
                state.isGameOver = true;
                const remainingPlayer = state.players[state.presences[0].sessionId];
                if (remainingPlayer) {
                    state.winner = remainingPlayer.marker;
                    dispatcher.broadcastMessage(OpCodes.GAME_OVER, JSON.stringify({ winner: state.winner, reason: 'disconnect' }));
                }
            }
        }
    }
    
    // If empty, match ends
    if (state.presences.length === 0) {
        return null;
    }
    return { state };
}

export function matchLoop(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, messages: nkruntime.MatchMessage[]): { state: MatchState } | null {
    // If game is over and players leave, handled in matchLeave.
    if (state.isGameOver) return { state };

    for (const message of messages) {
        if (message.opCode === OpCodes.MOVE_MADE) {
            const player = state.players[message.sender.sessionId];
            if (!player) continue;
            
            // Validate turn
            if (player.marker !== state.turnMover) {
                continue; // Ignore invalid turn moves
            }

            try {
                const data = JSON.parse(nk.binaryToString(message.data));
                const index = data.index;

                // Validate move
                if (typeof index === 'number' && index >= 0 && index < 9 && state.board[index] === null) {
                    state.board[index] = player.marker;
                    
                    // Check win
                    const winLines = [
                        [0,1,2], [3,4,5], [6,7,8], // Rows
                        [0,3,6], [1,4,7], [2,5,8], // Cols
                        [0,4,8], [2,4,6]           // Diags
                    ];

                    let hasWon = false;
                    for (const line of winLines) {
                        if (state.board[line[0]] && state.board[line[0]] === state.board[line[1]] && state.board[line[0]] === state.board[line[2]]) {
                            hasWon = true;
                            break;
                        }
                    }

                    if (hasWon) {
                        state.winner = player.marker;
                        state.isGameOver = true;
                    } else if (state.board.every(cell => cell !== null)) {
                        state.winner = 'DRAW';
                        state.isGameOver = true;
                    } else {
                        // Switch turn
                        state.turnMover = state.turnMover === 'X' ? 'O' : 'X';
                    }

                    // Broadcast State
                    dispatcher.broadcastMessage(OpCodes.BOARD_UPDATE, JSON.stringify({
                        board: state.board,
                        turnMover: state.turnMover
                    }));

                    // Broadcast Game Over
                    if (state.isGameOver) {
                        dispatcher.broadcastMessage(OpCodes.GAME_OVER, JSON.stringify({
                            winner: state.winner,
                            finalBoard: state.board
                        }));
                    }
                }

            } catch (e) {
                logger.error("Error parsing match message: " + e);
            }
        }
    }

    return { state };
}

export function matchTerminate(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, graceSeconds: number): { state: MatchState } | null {
    return { state };
}

export function matchSignal(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, dispatcher: nkruntime.MatchDispatcher, tick: number, state: MatchState, data: string): { state: MatchState, data?: string } | null {
    return { state, data };
}
