import React, { useState, useRef } from "react";
import { useApp } from "../context/AppContext";
import "./Lobby.css";

const Lobby: React.FC = () => {
  const { state, findRandomMatch, createPrivateRoom, joinPrivateRoom } = useApp();
  const [roomCode, setRoomCode] = useState("");
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [tab, setTab] = useState<"random" | "create" | "join">("random");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCreateRoom = async () => {
    const code = await createPrivateRoom();
    setCreatedCode(code);
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) return;
    await joinPrivateRoom(roomCode.trim());
  };

  const copyCode = () => {
    if (createdCode) {
      navigator.clipboard.writeText(createdCode);
    }
  };

  return (
    <div className="lobby-container">
      <div className="lobby-glow" />
      <div className="lobby-card">
        <div className="lobby-header">
          <div className="logo-grid">
            <span className="logo-x">X</span>
            <span className="logo-dot" />
            <span className="logo-o">O</span>
          </div>
          <h1 className="lobby-title">Tic-Tac-Toe</h1>
          <p className="lobby-subtitle">Multiplayer · Real-time · LAN Ready</p>
        </div>

        <div className="tab-bar">
          <button
            className={`tab-btn ${tab === "random" ? "active" : ""}`}
            onClick={() => setTab("random")}
          >
            🎲 Quick Match
          </button>
          <button
            className={`tab-btn ${tab === "create" ? "active" : ""}`}
            onClick={() => setTab("create")}
          >
            🏠 Create Room
          </button>
          <button
            className={`tab-btn ${tab === "join" ? "active" : ""}`}
            onClick={() => setTab("join")}
          >
            🔑 Join Room
          </button>
        </div>

        <div className="tab-content">
          {tab === "random" && (
            <div className="tab-panel">
              <p className="panel-desc">
                Get matched with another player on the network instantly.
              </p>
              <button
                className="primary-btn"
                onClick={findRandomMatch}
                disabled={state.loading}
              >
                {state.loading ? <span className="spinner" /> : "Find Match"}
              </button>
            </div>
          )}

          {tab === "create" && (
            <div className="tab-panel">
              <p className="panel-desc">
                Create a private room and share the code with a friend on the same network.
              </p>
              {createdCode ? (
                <div className="room-code-display">
                  <p className="code-label">Share this code:</p>
                  <div className="code-box">
                    <span className="code-text">{createdCode}</span>
                    <button className="copy-btn" onClick={copyCode} title="Copy code">
                      📋
                    </button>
                  </div>
                  <p className="code-hint">Waiting for opponent to join…</p>
                  <div className="waiting-dots">
                    <span /><span /><span />
                  </div>
                </div>
              ) : (
                <button
                  className="primary-btn"
                  onClick={handleCreateRoom}
                  disabled={state.loading}
                >
                  {state.loading ? <span className="spinner" /> : "Create Room"}
                </button>
              )}
            </div>
          )}

          {tab === "join" && (
            <div className="tab-panel">
              <p className="panel-desc">
                Enter the room code from your friend to join their game.
              </p>
              <div className="join-form">
                <input
                  ref={inputRef}
                  className="code-input"
                  type="text"
                  placeholder="Paste room code…"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleJoinRoom()}
                  spellCheck={false}
                />
                <button
                  className="primary-btn"
                  onClick={handleJoinRoom}
                  disabled={state.loading || !roomCode.trim()}
                >
                  {state.loading ? <span className="spinner" /> : "Join"}
                </button>
              </div>
            </div>
          )}
        </div>

        {state.error && (
          <div className="error-toast">
            ⚠️ {state.error}
          </div>
        )}
      </div>
    </div>
  );
};

export default Lobby;
