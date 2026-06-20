import { motion } from "framer-motion";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";
import Avatar from "../components/Avatar";

const players = [
  { rank: 1, name: "ChameleonKing", level: 42, wins: 312, avatar: "🦎", color: "#FFD93D" },
  { rank: 2, name: "ShadowBlend", level: 38, wins: 278, avatar: "🐺", color: "#C0C0C0" },
  { rank: 3, name: "HunterX", level: 35, wins: 241, avatar: "🦊", color: "#CD7F32" },
  { rank: 4, name: "ColorKing", level: 30, wins: 198, avatar: "🦁", color: "#6C63FF" },
  { rank: 5, name: "NinjaLizard", level: 27, wins: 165, avatar: "🐸", color: "#6C63FF" },
  { rank: 6, name: "CamoMaster", level: 24, wins: 143, avatar: "🐯", color: "#6C63FF" },
];

const podiumOrder = [players[1], players[0], players[2]]; // 2nd, 1st, 3rd
const podiumHeights = ["h-20", "h-28", "h-16"];
const podiumColors = ["#C0C0C0", "#FFD93D", "#CD7F32"];

export default function Leaderboard() {
  const { setScreen } = useGame();

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 overflow-y-auto">
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button onClick={() => setScreen("main-menu")} className="text-white/60 hover:text-white text-2xl">←</button>
        <h2 className="font-game text-white text-2xl">Leaderboard</h2>
      </motion.div>

      {/* Podium */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex items-end justify-center gap-4 mb-6 px-4"
      >
        {podiumOrder.map((p, i) => (
          <div key={p.name} className="flex flex-col items-center gap-2">
            <Avatar emoji={p.avatar} size="md" color={podiumColors[i]} />
            <p className="text-white font-game text-xs text-center truncate w-20">{p.name}</p>
            <motion.div
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.4 + i * 0.1, type: "spring", stiffness: 200 }}
              style={{ transformOrigin: "bottom", background: podiumColors[i] + "33", borderColor: podiumColors[i] }}
              className={`w-20 ${podiumHeights[i]} rounded-t-2xl border-2 flex items-start justify-center pt-2`}
            >
              <span className="font-game text-white text-lg" style={{ color: podiumColors[i] }}>
                {i === 1 ? "1" : i === 0 ? "2" : "3"}
              </span>
            </motion.div>
          </div>
        ))}
      </motion.div>

      {/* Full list */}
      <div className="flex flex-col gap-2 pb-8">
        {players.slice(3).map((p, i) => (
          <motion.div
            key={p.name}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.08 }}
            className="bg-card border border-white/10 rounded-2xl px-4 py-3 flex items-center gap-3"
          >
            <span className="font-game text-white/40 w-6 text-center">#{p.rank}</span>
            <Avatar emoji={p.avatar} size="sm" color={p.color} />
            <div className="flex-1">
              <p className="text-white font-game text-sm">{p.name}</p>
              <p className="text-white/40 text-xs font-body">Lv.{p.level}</p>
            </div>
            <p className="text-warning font-game">{p.wins} W</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
