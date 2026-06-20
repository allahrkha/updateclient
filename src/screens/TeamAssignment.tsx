import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useGame } from "../context/GameContext";

const teams = [
  {
    role: "chameleon",
    label: "CHAMELEON",
    emoji: "🦎",
    color: "#43E97B",
    bg: "from-green-900 to-dark",
    desc: "Blend into your surroundings. Stay hidden. Survive the round!",
  },
  {
    role: "hunter",
    label: "HUNTER",
    emoji: "🔍",
    color: "#FF6584",
    bg: "from-rose-900 to-dark",
    desc: "Find the hidden Chameleons. Scan the environment. Eliminate them all!",
  },
];

export default function TeamAssignment() {
  const { setScreen } = useGame();
  const [assigned] = useState(() => teams[Math.floor(Math.random() * teams.length)]);
  const [phase, setPhase] = useState<"reveal" | "show">("reveal");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("show"), 600);
    const t2 = setTimeout(() => setScreen("in-game"), 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [setScreen]);

  return (
    <div className={`h-full w-full flex flex-col items-center justify-center bg-gradient-to-b ${assigned.bg} overflow-hidden`}>
      <motion.div
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.2 }}
        className="text-[120px] mb-4 drop-shadow-2xl"
      >
        {assigned.emoji}
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: phase === "show" ? 1 : 0, y: 0 }}
        className="text-white/60 font-body text-lg mb-2"
      >
        You are a
      </motion.p>

      <motion.h1
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: phase === "show" ? 1 : 0.5, opacity: phase === "show" ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
        className="font-game text-5xl md:text-7xl mb-4 drop-shadow-[0_0_30px_currentColor]"
        style={{ color: assigned.color }}
      >
        {assigned.label}
      </motion.h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === "show" ? 1 : 0 }}
        transition={{ delay: 0.4 }}
        className="text-white/70 font-body text-center text-base px-8 max-w-sm"
      >
        {assigned.desc}
      </motion.p>

      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 3.4, delay: 0.6, ease: "linear" }}
        className="absolute bottom-0 left-0 h-1 rounded-full"
        style={{ background: assigned.color, width: "100%", transformOrigin: "left" }}
      />
    </div>
  );
}
