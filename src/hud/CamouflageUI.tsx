import { motion } from "framer-motion";

type AccuracyTier = "perfect" | "good" | "partial" | "poor";

const TIER_META: Record<AccuracyTier, { label: string; color: string }> = {
  perfect: { label: "Perfect Match!", color: "#43E97B" },
  good:    { label: "Good Match",     color: "#FFD93D" },
  partial: { label: "Partial Match",  color: "#FF9500" },
  poor:    { label: "Poor Match",     color: "#FF4757" },
};

export default function CamouflageUI({ accuracy, tier = "poor" }: { accuracy: number; tier?: string }) {
  const meta = TIER_META[(tier as AccuracyTier)] ?? TIER_META.poor;
  if (accuracy === 0) return null;
  const { label, color } = meta;

  return (
    <motion.div
      initial={{ x: 80, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="absolute right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2"
    >
      {/* Color circle */}
      <motion.div
        animate={{ boxShadow: [`0 0 10px ${color}`, `0 0 30px ${color}`, `0 0 10px ${color}`] }}
        transition={{ repeat: Infinity, duration: 1.5 }}
        className="w-14 h-14 rounded-full border-4 border-white/30"
        style={{ background: color }}
      />

      {/* Accuracy bar */}
      <div className="bg-dark/80 backdrop-blur rounded-2xl px-3 py-2 flex flex-col items-center w-20">
        <p className="font-game text-white text-lg">{accuracy}%</p>
        <div className="w-full bg-white/10 rounded-full h-2 mt-1">
          <motion.div
            animate={{ width: `${accuracy}%` }}
            transition={{ duration: 0.5 }}
            className="h-full rounded-full"
            style={{ background: color }}
          />
        </div>
        <p className="text-[9px] font-body mt-1 text-center" style={{ color }}>{label}</p>
      </div>
    </motion.div>
  );
}
