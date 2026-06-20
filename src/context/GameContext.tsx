import React, { createContext, useContext, useState, useCallback } from "react";
import {
  Screen, LocalPlayer, Room, GameState, MatchResult,
  Notification, Settings, TeamWinner,
} from "../types";

// ─── Defaults ─────────────────────────────────────────────────────────────────

const defaultPlayer: LocalPlayer = {
  id: "local-1",
  username: "ChameleonKing",
  level: 7,
  xp: 340,
  xpToNextLevel: 500,
  coins: 1240,
  gems: 48,
  avatar: "🦎",
  stats: {
    matchesPlayed: 42,
    wins: 28,
    losses: 14,
    kills: 97,
    avgSurvivalTime: 112,
  },
};

const defaultSettings: Settings = {
  musicVolume: 80,
  sfxVolume: 100,
  sensitivity: 50,
  graphicsQuality: "high",
  language: "English",
};

const defaultGameState: GameState = {
  timeLeft: 180,
  round: 1,
  chameléonsAlive: 5,
  huntersAlive: 2,
  score: 0,
  xpEarned: 0,
  camouflageAccuracy: 0,
  isHunterAiming: false,
  targetDetected: false,
};

// ─── Context Shape ────────────────────────────────────────────────────────────

interface GameContextType {
  screen: Screen;
  setScreen: (s: Screen) => void;
  localPlayer: LocalPlayer;
  setLocalPlayer: React.Dispatch<React.SetStateAction<LocalPlayer>>;
  room: Room | null;
  setRoom: React.Dispatch<React.SetStateAction<Room | null>>; // accepts value OR updater fn
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  matchResult: MatchResult | null;
  setMatchResult: React.Dispatch<React.SetStateAction<MatchResult | null>>;
  notifications: Notification[];
  addNotification: (n: Omit<Notification, "id">) => void;
  removeNotification: (id: string) => void;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  showLevelUp: boolean;
  setShowLevelUp: (v: boolean) => void;
  winner: TeamWinner;
  setWinner: React.Dispatch<React.SetStateAction<TeamWinner>>;
}

const GameContext = createContext<GameContextType | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreenState] = useState<Screen>("main-menu");
  const [localPlayer, setLocalPlayer] = useState<LocalPlayer>(defaultPlayer);
  const [room, setRoom] = useState<Room | null>(null);
  const [gameState, setGameState] = useState<GameState>(defaultGameState);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [winner, setWinner] = useState<TeamWinner>(null);

  const setScreen = useCallback((s: Screen) => setScreenState(s), []);

  const addNotification = useCallback((n: Omit<Notification, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setNotifications((prev) => [...prev, { ...n, id }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((x) => x.id !== id));
    }, 4000);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((x) => x.id !== id));
  }, []);

  return (
    <GameContext.Provider value={{
      screen, setScreen,
      localPlayer, setLocalPlayer,
      room, setRoom,
      gameState, setGameState,
      matchResult, setMatchResult,
      notifications, addNotification, removeNotification,
      settings, setSettings,
      showLevelUp, setShowLevelUp,
      winner, setWinner,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
