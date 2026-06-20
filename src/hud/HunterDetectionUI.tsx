import { motion, AnimatePresence } from "framer-motion";

interface Props {
  isAiming:        boolean;
  targetDetected:  boolean;
  showMissPenalty: boolean;
  onTag?:          () => void;
}

export default function HunterDetectionUI({ isAiming, targetDetected, showMissPenalty, onTag }: Props) {
  const crosshairColor = targetDetected ? "#FF4757" : "rgba(255,255,255,0.75)";

  return (
    <>
      {/* ── Crosshair (always visible for hunter) ── */}
      <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
        <motion.div
          animate={{
            scale: targetDetected ? [1, 1.2, 1] : 1,
            opacity: 1,
          }}
          transition={{ duration: 0.25, repeat: targetDetected ? Infinity : 0, repeatDelay: 0.4 }}
          className="relative w-10 h-10"
        >
          {/* Four crosshair arms */}
          {["top", "bottom", "left", "right"].map((dir) => (
            <div
              key={dir}
              className="absolute rounded-full"
              style={{
                background: crosshairColor,
                ...(dir === "top"    && { width: 2, height: 14, top: 0, left: "50%", transform: "translateX(-50%)" }),
                ...(dir === "bottom" && { width: 2, height: 14, bottom: 0, left: "50%", transform: "translateX(-50%)" }),
                ...(dir === "left"   && { height: 2, width: 14, left: 0, top: "50%", transform: "translateY(-50%)" }),
                ...(dir === "right"  && { height: 2, width: 14, right: 0, top: "50%", transform: "translateY(-50%)" }),
              }}
            />
          ))}
          {/* Center dot */}
          <div
            className="absolute w-1.5 h-1.5 rounded-full top-1/2 left-1/2"
            style={{ background: crosshairColor, transform: "translate(-50%,-50%)" }}
          />
          {/* Outer circle when target detected */}
          {targetDetected && (
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute inset-[-8px] rounded-full border-2"
              style={{ borderColor: crosshairColor }}
            />
          )}
        </motion.div>
      </div>

      {/* ── Target Found banner ── */}
      <AnimatePresence>
        {targetDetected && (
          <motion.div
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-30
                       bg-danger/90 rounded-2xl px-6 py-2 font-game text-white text-lg
                       border border-danger shadow-[0_0_20px_#FF4757]"
          >
            🎯 Target Found!
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Miss penalty flash ── */}
      <AnimatePresence>
        {showMissPenalty && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.35, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="absolute inset-0 z-40 pointer-events-none"
            style={{ background: "radial-gradient(circle, transparent 30%, #FF475788 100%)" }}
          />
        )}
      </AnimatePresence>

      {/* ── Miss text ── */}
      <AnimatePresence>
        {showMissPenalty && (
          <motion.div
            initial={{ scale: 1.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40
                       font-game text-danger text-3xl pointer-events-none"
            style={{ textShadow: "0 0 20px #FF4757" }}
          >
            MISS! ⏳
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Tap-to-tag button (mobile) ── */}
      <motion.button
        whileTap={{ scale: 0.88 }}
        onClick={onTag}
        className="absolute bottom-36 right-6 z-30 w-20 h-20 rounded-full
                   bg-danger/80 border-4 border-danger/60 backdrop-blur
                   flex flex-col items-center justify-center shadow-[0_0_20px_#FF475766]
                   font-game text-white text-xs"
      >
        <span className="text-2xl">🎯</span>
        TAG
      </motion.button>
    </>
  );
}
