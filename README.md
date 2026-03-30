# Tic-Tac-Toe Multiplayer Game

A real-time multiplayer Tic-Tac-Toe game built with **React** frontend and a **Nakama** backend server, featuring both Quick Match and private room (code-based) gameplay modes.

---

## 📋 Table of Contents

1. [Setup and Installation Instructions](#setup-and-installation-instructions)
2. [Architecture and Design Decisions](#architecture-and-design-decisions)
3. [Deployment Process Documentation](#deployment-process-documentation)
4. [API/Server Configuration Details](#apiserver-configuration-details)
5. [How to Test the Multiplayer Functionality](#how-to-test-the-multiplayer-functionality)

---

## 🚀 Setup and Installation Instructions

### Prerequisites

- **Node.js** (v16+) and **npm**
- **Docker** and **Docker Compose** (for backend deployment)
- **Git** (optional, for version control)

### Installation Steps

#### 1. Clone/Navigate to Project

```bash
cd tic-tac-toe
```

#### 2. Backend Setup

Navigate to the backend directory and install dependencies:

```bash
cd backend
npm install
npm run build
```

**What this does:**
- Installs Nakama runtime, Rollup bundler, and TypeScript dependencies
- Compiles TypeScript match handler and RPC functions into JavaScript bundle (`build/main.js`)
- Creates a dist folder with the compiled modules

#### 3. Frontend Setup

Navigate to the frontend directory and install dependencies:

```bash
cd ../frontend
npm install
```

**What this does:**
- Installs React, Nakama JS client, and testing libraries
- Prepares the dev server and build tools

#### 4. Environment Configuration (Frontend)

Create or verify `.env` file in `frontend/` (if needed):

```env
REACT_APP_NAKAMA_HOST=localhost
REACT_APP_NAKAMA_PORT=7350
REACT_APP_NAKAMA_USE_SSL=false
REACT_APP_NAKAMA_SERVER_KEY=defaultkey
```

> **Note:** These values are configured in `frontend/src/nakama/config.ts` by default.

---

### ⚙️ Running the Project

#### Start the Backend (Nakama + Database)

From the `backend/` directory:

```bash
docker compose up --build
```

**What happens:**
- Starts CockroachDB (database) on ports `26257` and `8080`
- Starts Nakama server on ports:
  - `7349`: gRPC (internal communication)
  - `7350`: WebSocket + REST API (client connections)
  - `7351`: Admin Console UI
- Loads compiled modules from `build/main.js`
- Runs database migrations

**Verify Nakama is running:**
- Console UI: `http://localhost:7351`

#### Start the Frontend (React Dev Server)

From the `frontend/` directory:

```bash
npm start
```

Opens `http://localhost:3000` and connects to the Nakama server.

#### Build Frontend for Production

```bash
npm run build
```

Output: Static files in `frontend/build/` ready for deployment.

---

## 🏗️ Architecture and Design Decisions

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend                           │
│  (Lobby → Matchmaking → Game → Winner)                      │
│            │            │        │                          │
│            └┬───────────┴────────┘                          │
│             │ WebSocket Connection                          │
│             ▼                                               │
│  ┌──────────────────────────────────────────────┐          │
│  │    Nakama Server (Node.js Runtime)           │          │
│  │  ┌─────────────────────────────────────────┐ │          │
│  │  │ Match Handler (tic-tac-toe logic)       │ │          │
│  │  │  - matchInit, matchJoin, matchLoop      │ │          │
│  │  │ RPC Functions                           │ │          │
│  │  │  - rpc_create_match (private rooms)     │ │          │
│  │  │ Matchmaker Hook                         │ │          │
│  │  │  - matchmakerMatched (quick match)      │ │          │
│  │  └─────────────────────────────────────────┘ │          │
│  │            │                  │               │          │
│  └────────────┼──────────────────┼───────────────┘          │
│               ▼                  ▼                          │
│        ┌─────────────────────────────────┐                 │
│        │    CockroachDB (SQL)            │                 │
│        │  - User sessions                │                 │
│        │  - Match state persistence      │                 │
│        │  - Leaderboards (future)        │                 │
│        └─────────────────────────────────┘                 │
└─────────────────────────────────────────────────────────────┘
```

### Core Components

#### Frontend

- **App.tsx**: Main app routing logic (Lobby, Game, Winner, Matchmaking screens)
- **AppContext.tsx**: Global state management (game state, player info, match data)
- **NakamaService.ts**: Abstraction layer for Nakama API
  - Device authentication
  - WebSocket connection management
  - RPC calls and matchmaker integration
- **Game.tsx**: Game board UI and move handler
- **Lobby.tsx**: Main menu (Quick Match, Join Room, Create Room)
- **Matchmaking.tsx**: Waiting screen for opponent
- **Winner.tsx**: Game result display

#### Backend

- **main.ts**: Module initialization
  - Registers match handler ("tic-tac-toe")
  - Registers RPC "rpc_create_match"
  - Registers matchmaker hook

- **match_handler.ts**: Implements Nakama match lifecycle:
  - **matchInit**: Sets up empty board, assigns X/O markers
  - **matchJoinAttempt**: Validates (max 2 players)
  - **matchJoin**: Assigns markers, starts game when 2 players join
  - **matchLeave**: Handles disconnection, awards win to remaining player
  - **matchLoop**: Processes moves, validates game state, checks for win/draw
  - **matchSignal**: Handles RPC signals (player moves sent via OpCodes)
  - **matchTerminate**: Cleanup when match ends

### Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Nakama as Backend** | Real-time multiplayer networking, built-in matchmaking, persistence, authentication—no need to build from scratch |
| **Turn-Based Game Logic** | Tick rate of 1/sec sufficient since game is turn-based; reduces server CPU load |
| **Device-Based Auth** | Anonymous authentication for quick play; device ID persists across sessions |
| **Two Match Modes** | Quick Match (auto-pair) for casual play, Room Codes for friends to meet |
| **OpCodes for Communication** | Type-safe message routing between client and match handler |
| **React Context for State** | Simple global state without Redux complexity; sufficient for this game scope |
| **CockroachDB** | Distributed SQL database; resilient and scalable; Nakama-compatible |

---

## 📦 Deployment Process Documentation

### Development Deployment

**Local Docker Compose (Current Setup):**

```bash
cd backend
docker compose up --build
```

- Builds and starts Nakama + CockroachDB in containers
- Auto-loads modules from `build/main.js`
- Accessible at `localhost:7350`

---

### Production Deployment

#### Step 1: Build Backend Modules

```bash
cd backend
npm run build
# Output: ./build/main.js
```

#### Step 2: Prepare Nakama Configuration

Update `docker-compose.yml` for production (or create `docker-compose.prod.yml`):

```yaml
# Example changes for production
nakama:
  image: heroiclabs/nakama:3.22.0
  environment:
    - NAKAMA_LOG_LEVEL=INFO  # Set to INFO (not DEBUG)
  # Add environment variables:
    - NAKAMA_SESSION_TOKEN_EXPIRY=7200
  # Use external managed database (AWS RDS / CloudSQL) instead of local CockroachDB
  depends_on:
    cockroachdb:
      condition: service_healthy
  volumes:
    - ./build:/nakama/data/modules
  restart: always
  # Add resource limits
  deploy:
    resources:
      limits:
        cpus: '2'
        memory: 2G
```

#### Step 3: Deploy Database

**Option A: Docker Compose with Managed DB**
- Update connection string to production CockroachDB cluster
- Run migrations: `nakama migrate up --database.address <prod-db-host>`

**Option B: Cloud Managed Database**
- Google Cloud SQL, AWS RDS, or CockroachDB Cloud
- Update `database.address` in Nakama config

#### Step 4: Deploy Nakama Server

**Using Docker:**

```bash
docker compose -f docker-compose.prod.yml up -d
```

**Using Kubernetes (for scaling):**

```bash
# Create configmap from modules
kubectl create configmap nakama-modules --from-file=build/

# Deploy Nakama Helm chart
helm install nakama heroiclabs/nakama \
  --set database.address=<prod-db> \
  --set modules.enabled=true
```

#### Step 5: Build and Deploy Frontend

```bash
cd frontend
npm run build
# Output: ./build/ (static files)
```

**Deploy to CDN / Static Hosting:**
- Upload `build/` to AWS S3, Netlify, Vercel, or cloud provider
- Set up CORS to allow requests to production Nakama server

**Update Frontend Config:**

```typescript
// frontend/src/nakama/config.ts
export const NAKAMA_HOST = "api.yourdomain.com";  // Production server
export const NAKAMA_PORT = 443;
export const NAKAMA_USE_SSL = true;
```

#### Step 6: Configure SSL/TLS

- Use **Nginx** or **Cloud Load Balancer** as reverse proxy
- Install SSL certificate (Let's Encrypt recommended)
- Forward traffic to Nakama on port 7350

**Example Nginx Config:**

```nginx
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://nakama:7350;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_buffering off;
    }
}
```

---

## 🔌 API/Server Configuration Details

### Nakama Configuration

#### Ports

| Port | Service | Purpose |
|------|---------|---------|
| 7349 | gRPC | Internal server-to-server communication |
| 7350 | WebSocket / REST | Client connections and API |
| 7351 | Console UI | Admin dashboard |
| 26257 | CockroachDB | Database internal port |
| 8080 | CockroachDB UI | Database admin panel |

#### Key Configuration Parameters

From `docker-compose.yml`:

```yaml
nakama:
  --name nakama1                          # Server instance name
  --database.address root@cockroachdb:26257  # DB connection string
  --logger.level DEBUG                    # Change to INFO in production
  --session.token_expiry_sec 7200         # Session duration (2 hours)
  --console.port 7351                     # Admin UI port
  --match.label_update_interval_ms 50     # Label update frequency (for filtering)
  --runtime.js_entrypoint main.js         # Module entry point
```

#### Environment Variables

```bash
# database.address - Connection to database
# logger.level - Logging level (DEBUG, INFO, WARN, ERROR)
# session.token_expiry_sec - Auth token lifetime
# console.port - Admin console port
# metrics.hook_function - Enable metrics collection
```

---

### Match Handler API

#### Registered Functions

**Match Handler: "tic-tac-toe"**

```typescript
interface MatchState {
  board: (string | null)[];        // 9 positions: null, 'X', or 'O'
  players: {
    [sessionId: string]: {
      presence: nkruntime.Presence;
      marker: string;               // 'X' or 'O'
    }
  };
  turnMover: string | null;         // 'X' or 'O'
  winner: string | null;            // 'X', 'O', 'DRAW', or null
  isGameOver: boolean;
  presences: nkruntime.Presence[];  // Ordered player list
}
```

#### Operation Codes (OpCodes)

```typescript
enum OpCodes {
  BOARD_UPDATE = 1,  // Server → Client: Board state update
  MOVE_MADE = 2,     // Client → Server: Player move { position: 0-8 }
  GAME_OVER = 3,     // Server → Client: Game result { winner, reason }
  GAME_START = 4,    // Server → Client: Game started { board, turnMover, players }
}
```

**RPC Functions:**

**`rpc_create_match`**
- Creates a private match with a 6-character room code
- **Input**: (no parameters)
- **Output**: `{ matchId: string, roomCode: string }`
- **Example Usage**:
  ```typescript
  const response = await nakamaService.getClient().rpc(session, "rpc_create_match", {});
  // Returns: { matchId: "match-xyz", roomCode: "ABC123" }
  ```

---

### Client-Side API Integration

#### NakamaService Methods

| Method | Description | Returns |
|--------|-------------|---------|
| `authenticate()` | Device-based anonymous auth | Session |
| `connectSocket()` | Establish WebSocket connection | Socket |
| `createMatch()` | Create private match with room code | `{ matchId, roomCode }` |
| `joinMatchByCode(code)` | Find and join room by code | matchId |
| `findOrCreateMatchmaker()` | Enter quick-match queue | Promise for `{ matchId, token }` |
| `getSocket()` | Get active WebSocket | Socket or null |
| `getSession()` | Get auth session | Session or null |

#### Connection Flow

```
1. authenticate()
   └── Gets device ID from localStorage (or generates new one)
   └── Calls client.authenticateDevice()
   └── Returns Session

2. connectSocket()
   └── Creates WebSocket connection
   └── Connects session to socket
   └── Enables real-time message listening

3. Match Join Options:
   a) Quick Match: findOrCreateMatchmaker()
      └── Adds client to matchmaker queue ("*", 2 players)
      └── Nakama auto-creates match when 2 players ready
      └── Returns matchId via onmatchmakermatched event

   b) Create Room: createMatch()
      └── Calls RPC rpc_create_match
      └── Returns roomCode (6 chars) + matchId
      └── Share code with friend

   c) Join Room: joinMatchByCode(code)
      └── Query matches filtered by label (code)
      └── Verify match not full (maxSize=1)
      └── Return matchId
```

---

### Message Protocol

**Client sends move:**

```typescript
socket.sendMatchData(matchId, OpCodes.MOVE_MADE, JSON.stringify({ position: 4 }));
```

**Server broadcasts board update:**

```typescript
dispatcher.broadcastMessage(
  OpCodes.BOARD_UPDATE,
  JSON.stringify({ board: state.board, turnMover: state.turnMover })
);
```

---

## 🧪 How to Test the Multiplayer Functionality

### Prerequisites

- Both backend (Nakama) and frontend (React) running locally
- Two browser windows or devices on the same network

### Test Scenario 1: Quick Match (Auto-Pairing)

#### Setup:
1. **Window 1**: `http://localhost:3000`
2. **Window 2**: `http://localhost:3000` (new tab or different browser)

#### Steps:
1. In **Window 1**: Click "Quick Match"
   - See "Waiting for opponent..."
2. In **Window 2**: Click "Quick Match"
   - Both windows receive "Game Started"
   - Window 1 is "X", Window 2 is "O"
3. **Window 1 (X)**: Click any position on the board
   - Move appears in both windows
   - Turn switches to "O"
4. **Window 2 (O)**: Click a different position
   - Move appears in both windows
   - Turn switches to "X"
5. Continue until someone wins or draw

#### Expected Results:
- ✅ Moves sync in real-time across both clients
- ✅ Turn properly alternates
- ✅ Win is detected (3 in a row) and declared
- ✅ Draw detected (board full, no winner)
- ✅ "Play Again" button resets for both

---

### Test Scenario 2: Private Room (Room Code)

#### Setup:
1. **Window 1**: `http://localhost:3000`
2. **Window 2**: `http://localhost:3000` (new tab or different browser)

#### Steps:
1. In **Window 1**: Click "Create Room"
   - See room code displayed (e.g., "ABC123")
2. Share code with **Window 2** (copy-paste, text, etc.)
3. In **Window 2**: Click "Join Room", enter code "ABC123", click "Join"
   - Both windows show "Waiting for second player..."
4. When both connected:
   - Game starts automatically
   - **Window 1**: "X", **Window 2**: "O"
5. Play game (see Scenario 1 steps 3-5)

#### Expected Results:
- ✅ Room code is unique and 6 characters
- ✅ Only 2 players can join (attempt 3rd player fails gracefully)
- ✅ Room is private to that code
- ✅ Real-time sync works as in Scenario 1

---

### Test Scenario 3: Disconnection Handling

#### Setup:
1. Start a game (Scenario 1 or 2)
2. Reach mid-game state

#### Steps:
1. In **Window 1** (mid-game): Refresh browser or close tab
2. **Window 2**: Should see "Opponent left" or error message
   - Window 2 player is declared winner
3. Window 2 can click "Play Again" → returns to Lobby

#### Expected Results:
- ✅ Server detects disconnect after few seconds
- ✅ Remaining player is notified
- ✅ Remaining player gets win (match doesn't hang)
- ✅ No orphaned matches

---

### Test Scenario 4: Edge Cases

#### A. Rapid Successive Moves
- **Action**: Both players click board simultaneously
- **Expected**: Server queues moves in order, prevents conflicts

#### B. Invalid Moves
- **Action**: Try clicking already-occupied cell
- **Expected**: Move rejected, no state change

#### C. Wrong Turn
- **Action**: Try to move when it's opponent's turn
- **Expected**: Move rejected or flagged

#### D. Network Latency Simulation
- Use browser DevTools → Network → "Slow 3G"
- Play game
- **Expected**: Moves eventually sync (latency visible but consistent)

---

### Test Scenario 5: Admin Console Verification

#### Access Nakama Console:
1. Open `http://localhost:7351`
2. Default auth: `admin` / `password`

#### Verify:
- [x] **Users**: New device IDs appear as players authenticate
- [x] **Matches**: Active matches listed with player count
- [x] **Sessions**: Active sessions for connected players
- [x] **Logs**: Match events logged (GAME_START, MOVE_MADE, GAME_OVER)

---

### Debugging & Logs

#### Backend Logs:
```bash
# Watch Nakama logs in real-time
docker compose logs -f nakama

# Look for:
# - "Module initialized" ✅
# - "Created authoritative match" (Quick Match success)
# - "Match %s initialized" (room code match)
# - "Player left" (disconnection)
# - Any TypeScript errors in match logic
```

#### Frontend Console:
Open DevTools (F12) in browser:
```javascript
// Check NakamaService singleton
console.log(nakamaService.getSession());  // Should show session

// Listen for match messages
socket.onmatchdata = (data) => console.log("Match message:", data);
```

#### Network Tab (DevTools):
- Filter by "WS" (WebSocket)
- Verify WebSocket stays open during gameplay
- Check message payloads (OpCodes 1-4)

---

### Performance Testing (Optional)

#### Simulate Multiple Matches:
```bash
# In Docker, scale Nakama (if using orchestration)
docker compose up --scale nakama=3

# Or use load testing tool:
# - k6 (https://k6.io/)
# - Artillery (https://artillery.io/)
```

---

## 🛠️ Troubleshooting

### Backend Won't Start

**Error:** `Cannot find module 'build/main.js'`
- **Fix**: Run `npm run build` in `backend/` first

**Error:** `port 7350 already in use`
- **Fix**: `docker compose down` then restart, or change port in `docker-compose.yml`

---

### Frontend Can't Connect to Backend

**Error:** `WebSocket connection failed`
- Check Nakama server is running: `docker compose ps`
- Verify `config.ts` values match backend ports
- Check firewall/network allows `localhost:7350`

---

### Match Not Starting After 2 Players Join

**Debug**:
1. Check Nakama logs: `docker compose logs nakama | grep "matchLoop"`
2. Verify `matchJoin` assigns both X and O markers
3. Ensure `dispatcher.broadcastMessage` is called with GAME_START opcode

---

### Moves Not Syncing

**Debug**:
1. Open DevTools → Network → WebSocket
2. Check message payloads contain OpCodes (1-4)
3. Verify client listen: `socket.onmatchdata = handler`
4. Check `match_handler.ts` matchLoop processes OpCode 2 (MOVE_MADE)

---

## 📚 Additional Resources

- **Nakama Documentation**: https://heroiclabs.com/docs/
- **Nakama JS Client**: https://github.com/heroiclabs/nakama-js
- **React Documentation**: https://react.dev
- **CockroachDB Docs**: https://www.cockroachlabs.com/docs/




**Last Updated:** March 2026  
**Maintainer:** Chandrashekhar Shukla
