import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";
import Card from "../components/Card";
import { audioSystem } from "../game/AudioSystem";

type Difficulty = "easy" | "medium" | "hard";

const DIFFICULTY_META: Record<Difficulty, { label: string; emoji: string; color: string; desc: string }> = {
  easy:   { label: "Easy",   emoji: "🌱", color: "#43E97B", desc: "3 chameleons · 1 hunter bot · Slow reactions" },
  medium: { label: "Medium", emoji: "🔥", color: "#FFD93D", desc: "5 chameleons · 2 hunter bots · Normal speed"  },
  hard:   { label: "Hard",   emoji: "💀", color: "#FF4757", desc: "8 chameleons · 3 hunter bots · Fast & smart"  },
};

export default function PlayScreen() {
  const { setScreen } = useGame();
  const [showPractice, setShowPractice] = useState(false);

  const handlePractice = (difficulty: Difficulty) => {
    audioSystem.unlock();
    audioSystem.playSFX("uiClick");
    // Store difficulty in sessionStorage so GameHUD can read it
    sessionStorage.setItem("practiceMode",       "true");
    sessionStorage.setItem("practiceDifficulty",  difficulty);
    setScreen("in-game");
  };

  const handleMultiplayer = (target: "create-room" | "join-room") => {
    audioSystem.playSFX("uiClick");
    sessionStorage.removeItem("practiceMode");
    setScreen(target);
  };

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4">

      {/* Header */}
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button
          onClick={() => { audioSystem.playSFX("uiClick"); setScreen("main-menu"); }}
          className="text-white/60 hover:text-white text-2xl"
        >←</button>
        <h2 className="font-game text-white text-2xl">Select Mode</h2>
      </motion.div>

      <div className="flex flex-col gap-4 flex-1 overflow-y-auto pb-6">

        {/* Multiplayer card */}
        <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
          <Card glow="#6C63FF44">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-primary/20 border border-primary/40">
                🌐
              </div>
              <div>
                <h3 className="font-game text-white text-lg">Multiplayer</h3>
                <p className="text-white/50 text-sm font-body">Play with real players online</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="primary" size="md" fullWidth onClick={() => handleMultiplayer("create-room")}>
                Create Room
              </Button>
              <Button variant="ghost" size="md" fullWidth onClick={() => handleMultiplayer("join-room")}>
                Join Room
              </Button>
            </div>
          </Card>
        </motion.div>

        {/* Practice mode card */}
        <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
          <Card glow="#43E97B44">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-accent/20 border border-accent/40">
                🤖
              </div>
              <div>
                <h3 className="font-game text-white text-lg">Practice vs Bots</h3>
                <p className="text-white/50 text-sm font-body">Train offline against AI · No server needed</p>
              </div>
            </div>
            <Button
              variant="accent"
              size="md"
              fullWidth
              onClick={() => {
                audioSystem.playSFX("uiClick");
                setShowPractice((v) => !v);
              }}
            >
              {showPractice ? "▲ Hide Options" : "▼ Choose Difficulty"}
            </Button>

            {/* Difficulty selector */}
            <AnimatePresence>
              {showPractice && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-2 mt-3">
                    {(Object.entries(DIFFICULTY_META) as [Difficulty, typeof DIFFICULTY_META.easy][]).map(([key, meta]) => (
                      <motion.button
                        key={key}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handlePractice(key)}
                        className="flex items-center gap-3 p-3 rounded-2xl border border-white/10
                                   bg-dark/50 hover:border-white/30 transition-all text-left"
                      >
                        <span className="text-2xl">{meta.emoji}</span>
                        <div className="flex-1">
                          <p className="font-game text-white text-base" style={{ color: meta.color }}>
                            {meta.label}
                          </p>
                          <p className="text-white/40 text-xs font-body">{meta.desc}</p>
                        </div>
                        <span className="text-white/30 text-lg">▶</span>
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
