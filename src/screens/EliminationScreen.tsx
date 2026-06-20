import { motion } from "framer-motion";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";

export default function EliminationScreen() {
  const { setScreen } = useGame();
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-dark overflow-hidden relative">
      {/* Red vignette */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.6, 0.3] }}
        transition={{ duration: 1 }}
        className="absolute inset-0 bg-danger/30 pointer-events-none"
        style={{ boxShadow: "inset 0 0 120px #FF4757" }}
      />

      <motion.div
        initial={{ scale: 2, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 15 }}
        className="text-[100px] mb-4"
      >
        😵
      </motion.div>

      <motion.h1
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="font-game text-white text-4xl mb-2"
      >
        You Were Found!
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-white/50 font-body text-base mb-10"
      >
        A Hunter spotted you. Better luck next time!
      </motion.p>

      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="flex flex-col gap-3 w-64"
      >
        <Button variant="primary" size="lg" fullWidth onClick={() => setScreen("in-game")}>
          👁️ Spectate
        </Button>
        <Button variant="ghost" size="lg" fullWidth onClick={() => setScreen("main-menu")}>
          🚪 Leave Match
        </Button>
      </motion.div>
    </div>
  );
}
