import React from "react";
import { AppProvider, useApp } from "./context/AppContext";
import Lobby from "./components/Lobby";
import Matchmaking from "./components/Matchmaking";
import Game from "./components/Game";
import Winner from "./components/Winner";
import "./index.css";

const Router: React.FC = () => {
  const { state } = useApp();
  switch (state.screen) {
    case "lobby":      return <Lobby />;
    case "matchmaking": return <Matchmaking />;
    case "game":       return <Game />;
    case "winner":     return <Winner />;
    default:           return <Lobby />;
  }
};

const App: React.FC = () => (
  <AppProvider>
    <Router />
  </AppProvider>
);

export default App;
