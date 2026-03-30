import {
    matchInit,
    matchJoinAttempt,
    matchJoin,
    matchLeave,
    matchLoop,
    matchTerminate,
    matchSignal
} from './match_handler';

// `nkruntime` types are available globally in Nakama script environment; explicit runtime import is not required.

function matchmakerMatched(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, matches: nkruntime.MatchmakerEntry[]): string | void {
    logger.info("Matchmaker matched %d players — creating authoritative match.", matches.length);
    try {
        const matchId = nk.matchCreate("tic-tac-toe", { type: "matchmaking" });
        logger.info("Created authoritative match %s for Quick Match.", matchId);
        return matchId;
    } catch (error) {
        logger.error("Failed to create match for matchmaker: %s", error);
    }
}

function rpcCreateMatch(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
    try {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let roomCode = "";
        for (let i = 0; i < 6; i++) {
            roomCode += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        const matchId = nk.matchCreate("tic-tac-toe", { "type": "private", "label": roomCode });
        return JSON.stringify({ matchId, roomCode });
    } catch (error) {
        logger.error('Error creating match: %s', error);
        throw error;
    }
}

function InitModule(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, initializer: nkruntime.Initializer) {
    logger.info("Initializing Tic-Tac-Toe module...");

    // Register the Match Handler
    initializer.registerMatch("tic-tac-toe", {
        matchInit,
        matchJoinAttempt,
        matchJoin,
        matchLeave,
        matchLoop,
        matchTerminate,
        matchSignal,
    });

    // Register an RPC function to create a private match with a code
    initializer.registerRpc("rpc_create_match", rpcCreateMatch);

    // Register the matchmaker hook so Quick Match creates an authoritative match
    initializer.registerMatchmakerMatched(matchmakerMatched);

    logger.info("Module initialized.");
}

// Ensure InitModule is available in the global scope
(globalThis as any).InitModule = InitModule;
