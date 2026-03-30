import { Client, Session, Socket } from "@heroiclabs/nakama-js";
import { NAKAMA_HOST, NAKAMA_PORT, NAKAMA_USE_SSL, NAKAMA_SERVER_KEY } from "./config";

class NakamaService {
  private client: Client;
  private session: Session | null = null;
  private socket: Socket | null = null;

  constructor() {
    this.client = new Client(NAKAMA_SERVER_KEY, NAKAMA_HOST, NAKAMA_PORT, NAKAMA_USE_SSL);
  }

  async authenticate(): Promise<Session> {
    // Use device ID stored in localStorage for persistent (but anonymous) identity
    let deviceId = localStorage.getItem("nakama_device_id");
    if (!deviceId) {
      // Fallback for non-secure contexts (LAN access without HTTPS)
      if (typeof crypto !== "undefined" && crypto.randomUUID) {
        deviceId = crypto.randomUUID();
      } else {
        deviceId = "dev-" + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
      }
      localStorage.setItem("nakama_device_id", deviceId);
    }

    this.session = await this.client.authenticateDevice(deviceId, true, `Player_${deviceId.substring(0, 6)}`);
    return this.session;
  }

  async connectSocket(): Promise<Socket> {
    if (!this.session) throw new Error("Not authenticated");
    const verbose = false;
    this.socket = this.client.createSocket(NAKAMA_USE_SSL, verbose);
    await this.socket.connect(this.session, false);
    return this.socket;
  }

  async createMatch(): Promise<{ matchId: string; roomCode: string }> {
    if (!this.session) throw new Error("Not authenticated");
    const response = await this.client.rpc(this.session, "rpc_create_match", {});
    return response.payload as { matchId: string; roomCode: string };
  }

  async joinMatchByCode(code: string): Promise<string> {
    if (!this.session) throw new Error("Not authenticated");

    const limit = 10;
    const authoritative = true;
    const label = code.toUpperCase();
    const minSize = 0; // Room could be empty if host just created it
    const maxSize = 1; // Room not full

    const response = await this.client.listMatches(this.session, limit, authoritative, label, minSize, maxSize);

    if (response.matches && response.matches.length > 0) {
      const matchId = response.matches[0].match_id;
      if (matchId) return matchId;
    }

    throw new Error(`Room ${code} not found or is full`);
  }

  async findOrCreateMatchmaker(): Promise<{ matchId?: string; token?: string }> {
    return new Promise((resolve, reject) => {
      if (!this.socket) { reject(new Error("Socket not connected")); return; }

      this.socket.onmatchmakermatched = (matched) => {
        if (matched.match_id || matched.token) {
          resolve({ matchId: matched.match_id, token: matched.token });
        } else {
          reject(new Error("No match ID or token returned from matchmaker"));
        }
      };

      this.socket.addMatchmaker("*", 2, 2, {}).catch(reject);
    });
  }

  getSocket(): Socket | null { return this.socket; }
  getSession(): Session | null { return this.session; }
  getClient(): Client { return this.client; }
}

export const nakamaService = new NakamaService();
