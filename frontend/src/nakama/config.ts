// The hostname is dynamically derived from where the page is served.
// This allows LAN players to connect to the correct Nakama server
// simply by opening the frontend URL on the same network.
export const NAKAMA_HOST = window.location.hostname;
export const NAKAMA_PORT = "7350";
export const NAKAMA_USE_SSL = false;
export const NAKAMA_SERVER_KEY = "defaultkey";

export const OpCodes = {
  BOARD_UPDATE: 1,
  MOVE_MADE: 2,
  GAME_OVER: 3,
  GAME_START: 4,
} as const;
