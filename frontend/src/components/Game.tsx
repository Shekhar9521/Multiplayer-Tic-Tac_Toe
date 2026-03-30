import React from "react";
import { useApp } from "../context/AppContext";
import "./Game.css";

const WINNING_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function getWinningCells(board: (string | null)[]): number[] {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return line;
  }
  return [];
}

const Game: React.FC = () => {
  const { state, makeMove } = useApp();
  const { game } = state;
  const winningCells = getWinningCells(game.board);

  const isMyTurn = game.myMarker === game.turnMover && game.status === "playing";
  const statusText = game.status === "waiting"
    ? "Waiting for opponent…"
    : isMyTurn
      ? `Your turn (${game.myMarker})`
      : `Opponent's turn (${game.turnMover})`;

  const handleCellClick = (index: number) => {
    if (!isMyTurn || game.board[index] !== null || game.status !== "playing") return;
    makeMove(index);
  };

  return (
    <div className="game-container">
      <div className="game-glow" />
      <div className="game-card">
        {/* Header */}
        <div className="game-header">
          <div className="player-tag">
            <span className={`marker-badge ${game.myMarker === "X" ? "x" : "o"}`}>
              {game.myMarker}
            </span>
            <span className="player-label">You</span>
          </div>
          {game.roomCode && (
            <div className="room-tag">
              <span className="room-code-label">Room</span>
              <span className="room-code-val">{game.roomCode}</span>
            </div>
          )}
          <div className="player-tag right">
            <span className="player-label">Opponent</span>
            <span className={`marker-badge ${game.myMarker === "X" ? "o" : "x"}`}>
              {game.myMarker === "X" ? "O" : "X"}
            </span>
          </div>
        </div>

        {/* Status */}
        <div className={`status-bar ${isMyTurn ? "my-turn" : ""}`}>
          <div className="status-dot" />
          <span>{statusText}</span>
        </div>

        {/* Board */}
        <div className="board">
          {game.board.map((cell, index) => {
            const isWinner = winningCells.includes(index);
            const isEmpty = cell === null;
            const canClick = isEmpty && isMyTurn && game.status === "playing";
            return (
              <button
                key={index}
                id={`cell-${index}`}
                className={[
                  "cell",
                  cell ? `cell-${cell.toLowerCase()}` : "",
                  isWinner ? "cell-winning" : "",
                  canClick ? "cell-hoverable" : "",
                ].join(" ")}
                onClick={() => handleCellClick(index)}
                aria-label={cell ?? (canClick ? "Empty cell" : "Taken")}
              >
                {cell && (
                  <span className="cell-symbol">{cell}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Game;
