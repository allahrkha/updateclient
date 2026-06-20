import { motion } from "framer-motion";
import { useState } from "react";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";

const spectatePlayers = ["HunterX", "ShadowBlend", "ColorKing"];

export default function SpectatorScreen() {
  const { setScreen } = useGame();
  const [idx, setIdx] = useState(0);
  const [freeCamera, setFreeCamera] = useState(false);

  return (
    <div className="h-full w-full relative bg-black overflow-hidden">
      {/* Fake game world */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-900 to-green-900 flex items-center justify-center">
        <p className="text-white/10 font-game text-2xl">[ Spectating: {spectatePlayers[idx]} ]</p>
      </div>

      {/* Spectator badge */}
      <motion.div
        initial={{ y: -40 }}
        animate={{ y: 0 }}
        className="absolute top-4 left-1/2 -translate-x-1/2 bg-dark/80 backdrop-blur rounded-2xl px-5 py-2 flex items-center gap-2"
      >
        <span className="w-2 h-2 rounded-full bg-danger animate-pulse" />
        <span className="text-white/70 font-body text-sm">SPECTATING</span>
        <span className="text-white font-game text-base">{spectatePlayers[idx]}</span>
      </motion.div>

      {/* Controls */}
      <motion.div
        initial={{ y: 80 }}
        animate={{ y: 0 }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3"
      >
        <Button variant="ghost" size="md" onClick={() => setIdx((i) => (i - 1 + spectatePlayers.length) % spectatePlayers.length)}>
          ← Prev
        </Button>
        <Button
          variant={freeCamera ? "accent" : "ghost"}
          size="md"
          onClick={() => setFreeCamera((f) => !f)}
        >
          📷 Free Cam
        </Button>
        <Button variant="ghost" size="md" onClick={() => setIdx((i) => (i + 1) % spectatePlayers.length)}>
          Next →
        </Button>
      </motion.div>

      <Button
        variant="danger"
        size="sm"
        className="absolute top-4 right-4"
        onClick={() => setScreen("main-menu")}
      >
        Leave
      </Button>
    </div>
  );
}
