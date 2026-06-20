import { useRef, useState } from "react";
import { motion } from "framer-motion";

interface Props {
  role: "chameleon" | "hunter";
  onBlend?: () => void;
  onJump?: () => void;
  onJoystick?: (x: number, y: number) => void;
}

export default function MobileControls({ role, onBlend, onJump, onJoystick }: Props) {
  const joystickRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxDist = 36;

  const handleMove = (e: React.TouchEvent) => {
    const rect = joystickRef.current?.getBoundingClientRect();
    if (!rect) return;
    const touch = e.touches[0];
    const dx = Math.max(-maxDist, Math.min(maxDist, touch.clientX - (rect.left + rect.width / 2)));
    const dy = Math.max(-maxDist, Math.min(maxDist, touch.clientY - (rect.top + rect.height / 2)));
    setKnob({ x: dx, y: dy });
    onJoystick?.(dx / maxDist, -dy / maxDist);
  };

  const handleEnd = () => {
    setKnob({ x: 0, y: 0 });
    onJoystick?.(0, 0);
  };

  return (
    <div className="absolute bottom-6 left-0 right-0 flex justify-between items-end px-6 z-20 pointer-events-none">

      {/* LEFT: Virtual Joystick */}
      <div
        ref={joystickRef}
        onTouchStart={handleMove}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
        className="w-24 h-24 rounded-full bg-white/10 border-2 border-white/20 backdrop-blur
                   flex items-center justify-center relative pointer-events-auto select-none"
      >
        <motion.div
          animate={{ x: knob.x, y: knob.y }}
          transition={{ type: "spring", stiffness: 600, damping: 30 }}
          className="w-10 h-10 rounded-full bg-white/40 border-2 border-white/60"
        />
      </div>

      {/* RIGHT: Action buttons */}
      <div className="flex flex-col gap-3 items-end pointer-events-auto">
        <div className="flex gap-3">
          <ActionBtn emoji="⚙️" label="" color="bg-white/20" onClick={() => {}} />
        </div>
        <div className="flex gap-3">
          {role === "chameleon" && (
            <ActionBtn emoji="🎨" label="Blend" color="bg-accent/80" onClick={onBlend} large />
          )}
          {role === "hunter" && (
            <ActionBtn emoji="🎯" label="Scan" color="bg-secondary/80" onClick={() => {}} large />
          )}
          <ActionBtn emoji="🖐️" label="Use" color="bg-primary/70" onClick={() => {}} />
        </div>
        <div className="flex gap-3">
          <ActionBtn emoji="⬆️" label="Jump" color="bg-warning/70" onClick={onJump} large />
        </div>
      </div>
    </div>
  );
}

function ActionBtn({ emoji, label, color, onClick, large }: {
  emoji: string; label: string; color: string;
  onClick?: () => void; large?: boolean;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      className={`${large ? "w-16 h-16" : "w-12 h-12"} rounded-full ${color}
                  border-2 border-white/30 flex flex-col items-center justify-center
                  backdrop-blur select-none shadow-lg`}
    >
      <span className={large ? "text-2xl" : "text-lg"}>{emoji}</span>
      {label && <span className="text-white text-[9px] font-body font-bold">{label}</span>}
    </motion.button>
  );
}
