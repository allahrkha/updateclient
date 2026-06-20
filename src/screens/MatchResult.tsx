import { motion } from "framer-motion";
import { useEffect } from "react";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";
import { audioSystem } from "../game/AudioSystem";

export default function MatchResult() {
  const { matchResult, winner, setScreen, setShowLevelUp, localPlayer } = useGame();

  useEffect(() => {
    audioSystem.playSFX(winner === "chameleons" ? "victory" : "defeat");
  }, [winner]);

  const isChameleon = winner === "chameleons";
  const color = isChameleon ? "#43E97B" : "#FF6584";
  const emoji = isChameleon ? "🦎" : "🔍";
  const label = isChameleon ? "Chameleons Win!" : "Hunters Win!";

  const stats = [
    { label: "XP Earned",     value: `+${matchResult?.xpEarned ?? 0}`,    icon: "⬆️", color: "#6C63FF" },
    { label: "Coins",         value: `+${matchResult?.coinsEarned ?? 0}`, icon: "🪙", color: "#FFD93D" },
    { label: "Eliminations",  value:  matchResult?.kills ?? 0,            icon: "⚔️", color: "#FF6584" },
    { label: "Survival Time", value: `${matchResult?.survivalTime ?? 0}s`,icon: "⏱️", color: "#43E97B" },
  ];

  return (
    <div className="h-full w-full flex flex-col items-center bg-gradient-to-b from-dark to-[#1a1a3e] overflow-y-auto px-4 py-6">

      {/* Winner banner */}
      <motion.div
        initial={{ scale: 0, rotate: -10 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
        className="rounded-3xl px-8 py-4 text-center mb-6 border-2 w-full"
        style={{ background: color + "22", borderColor: color + "66", boxShadow: `0 0 40px ${color}44` }}
      >
        <motion.div
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-6xl mb-2"
        >
          {emoji}
        </motion.div>
        <h1 className="font-game text-white text-3xl" style={{ textShadow: `0 0 20px ${color}` }}>
          {label}
        </h1>
        {matchResult?.mvp && (
          <p className="text-white/60 font-body text-sm mt-1">
            MVP: <span className="text-warning font-bold">⭐ {matchResult.mvp}</span>
          </p>
        )}
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 w-full mb-6">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.1 }}
            className="bg-card border border-white/10 rounded-2xl p-4 text-center"
          >
            <p className="text-2xl mb-1">{s.icon}</p>
            <p className="font-game text-white text-xl" style={{ color: s.color }}>{s.value}</p>
            <p className="text-white/40 text-xs font-body">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Buttons */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="flex flex-col gap-3 w-full"
      >
        <Button variant="primary" size="lg" fullWidth onClick={() => {
          audioSystem.playSFX("uiClick");
          setShowLevelUp(true);
          setScreen("main-menu");
        }}>
          🎮 Play Again
        </Button>
        <Button variant="ghost" size="lg" fullWidth onClick={() => {
          audioSystem.playSFX("uiClick");
          setScreen("main-menu");
        }}>
          🏠 Return Home
        </Button>
      </motion.div>
    </div>
  );
}
