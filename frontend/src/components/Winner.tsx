import React, { useEffect, useRef } from "react";
import { useApp } from "../context/AppContext";
import "./Winner.css";

const Winner: React.FC = () => {
  const { state, resetGame } = useApp();
  const { game } = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isDraw = game.winner === "DRAW";
  const isMyWin = game.winner !== null && game.winner === game.myMarker;
  const headline = isDraw ? "It's a Draw!" : isMyWin ? "You Won! 🎉" : "You Lost";

  // Confetti animation
  useEffect(() => {
    if (!isMyWin) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: { x: number; y: number; vx: number; vy: number; color: string; size: number; rotation: number; rotationSpeed: number }[] = [];
    const colors = ["#a78bfa", "#60a5fa", "#f472b6", "#34d399", "#fbbf24", "#f87171"];

    for (let i = 0; i < 120; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        vx: (Math.random() - 0.5) * 2,
        vy: Math.random() * 3 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 4,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 5,
      });
    }

    let animId: number;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        if (p.y > canvas.height) {
          p.y = -p.size;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });
      animId = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(animId);
  }, [isMyWin]);

  return (
    <div className="winner-container">
      {isMyWin && <canvas ref={canvasRef} className="confetti-canvas" />}
      <div className={`winner-card ${isDraw ? "draw" : isMyWin ? "win" : "lose"}`}>
        <div className="winner-icon">
          {isDraw ? "🤝" : isMyWin ? "🏆" : "😔"}
        </div>
        <h1 className="winner-headline">{headline}</h1>
        {!isDraw && (
          <div className="winner-detail">
            <span className={`big-marker ${game.winner === "X" ? "x" : "o"}`}>
              {game.winner}
            </span>
            <span className="winner-label">
              {isMyWin ? "wins the round" : "wins the round"}
            </span>
          </div>
        )}
        <div className="winner-board">
          {game.board.map((cell, i) => (
            <div key={i} className={`mini-cell ${cell ? `mini-${cell.toLowerCase()}` : ""}`}>
              {cell}
            </div>
          ))}
        </div>
        <div className="winner-actions">
          <button id="btn-play-again" className="play-again-btn" onClick={resetGame}>
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};

export default Winner;
