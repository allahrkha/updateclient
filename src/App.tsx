import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useGame } from "./context/GameContext";
import IntroScene from "./intro/IntroScene";
import MainMenu from "./screens/MainMenu";
import PlayScreen from "./screens/PlayScreen";
import CreateRoom from "./screens/CreateRoom";
import JoinRoom from "./screens/JoinRoom";
import WaitingLobby from "./screens/WaitingLobby";
import TeamAssignment from "./screens/TeamAssignment";
import GameHUD from "./screens/GameHUD";
import EliminationScreen from "./screens/EliminationScreen";
import SpectatorScreen from "./screens/SpectatorScreen";
import MatchResult from "./screens/MatchResult";
import Leaderboard from "./screens/Leaderboard";
import ProfileScreen from "./screens/ProfileScreen";
import SettingsScreen from "./screens/SettingsScreen";
import LevelUpPopup from "./screens/LevelUpPopup";
import NotificationStack from "./components/Notification";

const pageVariants = {
  initial: { opacity: 0, scale: 0.97 },
  animate: { opacity: 1, scale: 1 },
  exit:    { opacity: 0, scale: 1.02 },
};

function ScreenRenderer() {
  const { screen } = useGame();

  const screens: Record<typeof screen, JSX.Element> = {
    "main-menu":       <MainMenu />,
    "play":            <PlayScreen />,
    "create-room":     <CreateRoom />,
    "join-room":       <JoinRoom />,
    "waiting-lobby":   <WaitingLobby />,
    "team-assignment": <TeamAssignment />,
    "in-game":         <GameHUD />,
    "elimination":     <EliminationScreen />,
    "spectator":       <SpectatorScreen />,
    "match-result":    <MatchResult />,
    "leaderboard":     <Leaderboard />,
    "profile":         <ProfileScreen />,
    "settings":        <SettingsScreen />,
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={screen}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: 0.2 }}
        className="h-full w-full"
      >
        {screens[screen]}
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  const [introPlayed, setIntroPlayed] = useState(false);

  if (!introPlayed) {
    return <IntroScene onDone={() => setIntroPlayed(true)} />;
  }

  return (
    <>
      <ScreenRenderer />
      <LevelUpPopup />
      <NotificationStack />
    </>
  );
}
