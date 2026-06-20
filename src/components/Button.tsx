import { motion } from "framer-motion";
import { ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "accent";
type Size = "sm" | "md" | "lg" | "xl";

const variantStyles: Record<Variant, string> = {
  primary:   "bg-primary text-white shadow-[0_6px_0_#4c45cc]",
  secondary: "bg-secondary text-white shadow-[0_6px_0_#cc4a63]",
  danger:    "bg-danger text-white shadow-[0_6px_0_#cc1f2f]",
  ghost:     "bg-white/10 text-white border border-white/20",
  accent:    "bg-accent text-dark shadow-[0_6px_0_#28b85a]",
};

const sizeStyles: Record<Size, string> = {
  sm: "px-4 py-2 text-sm rounded-xl",
  md: "px-6 py-3 text-base rounded-2xl",
  lg: "px-8 py-4 text-lg rounded-2xl",
  xl: "px-10 py-5 text-xl rounded-3xl",
};

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: Variant;
  size?: Size;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export default function Button({
  children, onClick, variant = "primary", size = "md",
  className = "", disabled = false, fullWidth = false,
}: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: 0.93, y: 4 }}
      whileHover={{ scale: 1.04, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      onClick={onClick}
      disabled={disabled}
      className={`
        font-game tracking-wide select-none cursor-pointer
        transition-colors duration-150 active:translate-y-1
        ${variantStyles[variant]} ${sizeStyles[size]}
        ${fullWidth ? "w-full" : ""}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
    >
      {children}
    </motion.button>
  );
}
