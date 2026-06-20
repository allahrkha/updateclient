import { AnimatePresence, motion } from "framer-motion";
import { useGame } from "../context/GameContext";

const icons: Record<string, string> = {
  "player-joined": "👋",
  "friend-online": "🟢",
  "level-up": "⬆️",
  "achievement": "🏆",
  "daily-reward": "🎁",
};

export default function NotificationStack() {
  const { notifications, removeNotification } = useGame();
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {notifications.map((n) => (
          <motion.div
            key={n.id}
            initial={{ opacity: 0, x: 80, scale: 0.8 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 80, scale: 0.8 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            onClick={() => removeNotification(n.id)}
            className="pointer-events-auto bg-card border border-white/20 rounded-2xl px-4 py-3
                       flex items-center gap-3 shadow-2xl min-w-[220px] cursor-pointer"
          >
            <span className="text-2xl">{icons[n.type]}</span>
            <span className="text-white text-sm font-body font-semibold">{n.message}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
