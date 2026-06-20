export type Screen =
  | "main-menu"
  | "play"
  | "create-room"
  | "join-room"
  | "waiting-lobby"
  | "team-assignment"
  | "in-game"
  | "elimination"
  | "spectator"
  | "match-result"
  | "leaderboard"
  | "profile"
  | "settings";

export type PlayerRole = "chameleon" | "hunter" | "unassigned";
export type RoomStatus = "waiting" | "playing" | "ended";
export type TeamWinner = "chameleons" | "hunters" | null;

export interface Player {
  id: string;
  username: string;
  role: PlayerRole;
  color: string;
  isAlive: boolean;
  score: number;
  isHost: boolean;
  isReady: boolean;
  level: number;
  avatar: string;
}

export interface Room {
  code: string;
  name: string;
  hostId: string;
  players: Player[];
  status: RoomStatus;
  maxPlayers: number;
  map: string;
  isPrivate: boolean;
}

export interface GameState {
  timeLeft: number;
  round: number;
  chameléonsAlive: number;
  huntersAlive: number;
  score: number;
  xpEarned: number;
  camouflageAccuracy: number;
  isHunterAiming: boolean;
  targetDetected: boolean;
}

export interface MatchResult {
  winner: TeamWinner;
  xpEarned: number;
  coinsEarned: number;
  kills: number;
  survivalTime: number;
  mvp: string;
}

export interface LocalPlayer {
  id: string;
  username: string;
  level: number;
  xp: number;
  xpToNextLevel: number;
  coins: number;
  gems: number;
  avatar: string;
  stats: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    kills: number;
    avgSurvivalTime: number;
  };
}

export interface Notification {
  id: string;
  type: "player-joined" | "friend-online" | "level-up" | "achievement" | "daily-reward";
  message: string;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  sensitivity: number;
  graphicsQuality: "low" | "medium" | "high";
  language: string;
}
