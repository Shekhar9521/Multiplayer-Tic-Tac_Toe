import React from "react";
import { useApp } from "../context/AppContext";
import "./Matchmaking.css";

const Matchmaking: React.FC = () => {
  const { resetGame } = useApp();

  return (
    <div className="mm-container">
      <div className="mm-card">
        <div className="mm-orbit">
          <div className="mm-ring mm-ring-1" />
          <div className="mm-ring mm-ring-2" />
          <div className="mm-ring mm-ring-3" />
          <div className="mm-center">
            <span>?</span>
          </div>
        </div>
        <h2 className="mm-title">Finding a Match</h2>
        <p className="mm-sub">Looking for an opponent on the network…</p>
        <button className="cancel-btn" onClick={resetGame}>Cancel</button>
      </div>
    </div>
  );
};

export default Matchmaking;
