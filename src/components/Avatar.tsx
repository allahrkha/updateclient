interface AvatarProps {
  emoji?: string;
  size?: "sm" | "md" | "lg" | "xl";
  color?: string;
  className?: string;
}

const sizes = { sm: "w-8 h-8 text-lg", md: "w-12 h-12 text-2xl", lg: "w-16 h-16 text-3xl", xl: "w-24 h-24 text-5xl" };

export default function Avatar({ emoji = "🦎", size = "md", color = "#6C63FF", className = "" }: AvatarProps) {
  return (
    <div
      className={`rounded-full flex items-center justify-center border-4 border-white/20 ${sizes[size]} ${className}`}
      style={{ background: `radial-gradient(circle at 35% 35%, ${color}cc, ${color}66)` }}
    >
      {emoji}
    </div>
  );
}
