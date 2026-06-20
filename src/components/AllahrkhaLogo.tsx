import { useRef, useEffect } from "react";
import "../styles/allahrkha.css";

export default function AllahrkhaLogo() {
  const logoRef = useRef<HTMLDivElement>(null);

  // Mobile tap pulse effect
  const handleTap = () => {
    const el = logoRef.current;
    if (!el) return;
    el.classList.remove("allahrkha-pulse");
    void el.offsetWidth; // reflow
    el.classList.add("allahrkha-pulse");
  };

  // Particle burst on hover (PC)
  useEffect(() => {
    const container = logoRef.current;
    if (!container) return;

    const createParticle = () => {
      const p = document.createElement("span");
      p.className = "allahrkha-particle";
      const angle = Math.random() * 360;
      const dist  = 18 + Math.random() * 28;
      p.style.setProperty("--angle", `${angle}deg`);
      p.style.setProperty("--dist",  `${dist}px`);
      p.style.left = `${20 + Math.random() * 60}%`;
      p.style.top  = `${20 + Math.random() * 60}%`;
      container.appendChild(p);
      setTimeout(() => p.remove(), 900);
    };

    let interval: ReturnType<typeof setInterval> | null = null;

    const onEnter = () => {
      interval = setInterval(createParticle, 80);
    };
    const onLeave = () => {
      if (interval) clearInterval(interval);
    };

    container.addEventListener("mouseenter", onEnter);
    container.addEventListener("mouseleave", onLeave);
    return () => {
      container.removeEventListener("mouseenter", onEnter);
      container.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={logoRef}
      className="allahrkha-wrap"
      onClick={handleTap}
      onTouchEnd={handleTap}
    >
      {/* Ambient glow layer */}
      <div className="allahrkha-glow" aria-hidden="true" />

      {/* The word, letter by letter for staggered coloring */}
      <span className="allahrkha-text" aria-label="ALLAHRKHA">
        {"ALLAHRKHA".split("").map((ch, i) => (
          <span
            key={i}
            className="allahrkha-letter"
            style={{ animationDelay: `${i * -0.28}s` }}
          >
            {ch}
          </span>
        ))}
      </span>

      {/* Shimmer sweep */}
      <div className="allahrkha-shimmer" aria-hidden="true" />
    </div>
  );
}
