import { motion } from "framer-motion";
import { useGame } from "../context/GameContext";
import Avatar from "../components/Avatar";
import ProgressBar from "../components/ProgressBar";
import Card from "../components/Card";

export default function ProfileScreen() {
  const { localPlayer, setScreen } = useGame();
  const { stats } = localPlayer;

  const statItems = [
    { label: "Matches", value: stats.matchesPlayed, icon: "🎮" },
    { label: "Wins", value: stats.wins, icon: "🏆" },
    { label: "Losses", value: stats.losses, icon: "💀" },
    { label: "Kills", value: stats.kills, icon: "⚔️" },
    { label: "Avg Survival", value: `${stats.avgSurvivalTime}s`, icon: "⏱️" },
    { label: "Win Rate", value: `${Math.round((stats.wins / stats.matchesPlayed) * 100)}%`, icon: "📊" },
  ];

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 overflow-y-auto">
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button onClick={() => setScreen("main-menu")} className="text-white/60 hover:text-white text-2xl">←</button>
        <h2 className="font-game text-white text-2xl">Profile</h2>
      </motion.div>

      {/* Avatar & info */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col items-center mb-6"
      >
        <Avatar emoji={localPlayer.avatar} size="xl" color="#6C63FF" className="mb-3 ring-4 ring-primary/40" />
        <h3 className="font-game text-white text-2xl">{localPlayer.username}</h3>
        <div className="flex items-center gap-2 mt-1">
          <span className="bg-warning/20 text-warning font-game text-sm px-3 py-1 rounded-full">Lv.{localPlayer.level}</span>
        </div>
        <div className="w-48 mt-3">
          <ProgressBar value={localPlayer.xp} max={localPlayer.xpToNextLevel} color="#6C63FF" label="XP" />
        </div>
      </motion.div>

      {/* Stats */}
      <p className="text-white/40 text-sm font-body mb-3">Statistics</p>
      <div className="grid grid-cols-2 gap-3 pb-8">
        {statItems.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.07 }}
          >
            <Card className="text-center">
              <p className="text-2xl mb-1">{s.icon}</p>
              <p className="font-game text-white text-xl">{s.value}</p>
              <p className="text-white/40 text-xs font-body">{s.label}</p>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
