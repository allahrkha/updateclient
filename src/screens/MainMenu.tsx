import { motion } from "framer-motion";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";
import AllahrkhaLogo from "../components/AllahrkhaLogo";
import { audioSystem } from "../game/AudioSystem";
import Avatar from "../components/Avatar";
import ProgressBar from "../components/ProgressBar";

export default function MainMenu() {
  const { localPlayer, setScreen } = useGame();

  const navigate = (screen: Parameters<typeof setScreen>[0]) => {
    audioSystem.unlock();
    audioSystem.playSFX("uiClick");
    setScreen(screen);
  };

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark via-[#1a1a3e] to-dark overflow-hidden">

      {/* ALLAHRKHA logo — top-right */}
      <AllahrkhaLogo />

      {/* Animated background blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-80px] left-[-80px] w-64 h-64 rounded-full bg-primary/20 blur-3xl animate-pulse" />
        <div className="absolute bottom-[-60px] right-[-60px] w-56 h-56 rounded-full bg-secondary/20 blur-3xl animate-pulse-fast" />
        <div className="absolute top-1/2 left-1/3 w-40 h-40 rounded-full bg-accent/10 blur-2xl animate-bounce-slow" />
      </div>

      {/* Top player bar */}
      <motion.div
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 flex items-center gap-3 px-4 pt-6 pb-3"
      >
        <Avatar emoji={localPlayer.avatar} size="md" color="#6C63FF" />
        <div className="flex-1 min-w-0">
          <p className="font-game text-white text-base truncate">{localPlayer.username}</p>
          <div className="flex items-center gap-1">
            <span className="text-warning text-xs font-body font-bold">Lv.{localPlayer.level}</span>
            <ProgressBar value={localPlayer.xp} max={localPlayer.xpToNextLevel} color="#FFD93D" className="flex-1" />
          </div>
        </div>
        <div className="flex gap-3">
          <div className="flex items-center gap-1 bg-warning/20 rounded-xl px-3 py-1">
            <span className="text-warning text-sm">🪙</span>
            <span className="text-warning font-game text-sm">{localPlayer.coins}</span>
          </div>
          <div className="flex items-center gap-1 bg-primary/20 rounded-xl px-3 py-1">
            <span className="text-primary text-sm">💎</span>
            <span className="text-primary font-game text-sm">{localPlayer.gems}</span>
          </div>
        </div>
      </motion.div>

      {/* Game logo */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
        className="relative z-10 flex flex-col items-center mt-4 mb-6"
      >
        <motion.div
          animate={{ rotate: [0, -5, 5, -5, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-7xl mb-2"
        >
          🦎
        </motion.div>
        <h1 className="font-game text-white text-3xl md:text-5xl drop-shadow-[0_4px_8px_rgba(108,99,255,0.8)]">
          Chameleon
        </h1>
        <p className="font-game text-secondary text-lg md:text-2xl tracking-widest">HIDE & SEEK</p>
      </motion.div>

      {/* Main buttons */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.5 }}
        className="relative z-10 flex flex-col gap-4 px-6"
      >
        <Button variant="primary" size="xl" fullWidth onClick={() => navigate("play")}>
          🎮 PLAY
        </Button>
        <Button variant="secondary" size="lg" fullWidth onClick={() => navigate("join-room")}>
          🔑 PRIVATE ROOM
        </Button>
        <Button variant="ghost" size="lg" fullWidth onClick={() => navigate("play")}>
          🤖 PRACTICE MODE
        </Button>
      </motion.div>

      {/* Bottom navigation */}
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="relative z-10 mt-auto flex justify-around items-center px-6 py-4 border-t border-white/10 bg-dark/60 backdrop-blur-sm"
      >
        {[
          { icon: "🏠", label: "Home", screen: "main-menu" as const },
          { icon: "🏆", label: "Ranks", screen: "leaderboard" as const },
          { icon: "👤", label: "Profile", screen: "profile" as const },
          { icon: "⚙️", label: "Settings", screen: "settings" as const },
        ].map(({ icon, label, screen }) => (
          <button
            key={label}
            onClick={() => setScreen(screen)}
            className="flex flex-col items-center gap-1 text-white/60 hover:text-white transition-colors"
          >
            <span className="text-2xl">{icon}</span>
            <span className="text-xs font-body">{label}</span>
          </button>
        ))}
      </motion.div>
    </div>
  );
}
