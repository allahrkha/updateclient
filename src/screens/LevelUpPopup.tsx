import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";
import { useGame } from "../context/GameContext";
import { audioSystem } from "../game/AudioSystem";
import Button from "../components/Button";

export default function LevelUpPopup() {
  const { showLevelUp, setShowLevelUp, localPlayer } = useGame();

  useEffect(() => {
    if (showLevelUp) audioSystem.playSFX("levelUp");
  }, [showLevelUp]);

  return (
    <AnimatePresence>
      {showLevelUp && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-dark/90 z-50 flex items-center justify-center px-6"
        >
          {/* Sparkles */}
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-2 h-2 rounded-full bg-warning"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{
                x: Math.cos((i / 12) * Math.PI * 2) * 160,
                y: Math.sin((i / 12) * Math.PI * 2) * 160,
                opacity: 0,
                scale: 0,
              }}
              transition={{ duration: 1, delay: 0.3 + i * 0.05 }}
            />
          ))}

          <motion.div
            initial={{ scale: 0.5, y: 60 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.5, y: 60 }}
            transition={{ type: "spring", stiffness: 200, damping: 18 }}
            className="bg-card border border-warning/40 rounded-3xl p-8 text-center w-full max-w-sm
                       shadow-[0_0_60px_#FFD93D44]"
          >
            <motion.div
              animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="text-7xl mb-3"
            >
              ⬆️
            </motion.div>

            <p className="text-warning font-game text-lg mb-1">LEVEL UP!</p>
            <motion.h1
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
              className="font-game text-white text-6xl mb-4"
            >
              {localPlayer.level + 1}
            </motion.h1>

            <div className="bg-primary/10 border border-primary/30 rounded-2xl p-3 mb-6">
              <p className="text-white/60 font-body text-sm mb-1">Rewards Unlocked</p>
              <div className="flex justify-center gap-4 text-2xl">
                <span title="New Skin">👕</span>
                <span title="Emote">💃</span>
                <span title="Coins">🪙</span>
              </div>
            </div>

            <Button variant="accent" size="lg" fullWidth onClick={() => setShowLevelUp(false)}>
              Continue 🎉
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
