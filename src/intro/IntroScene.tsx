import { useEffect, useRef } from "react";
import { IntroEngine } from "./introEngine";
import "../styles/intro.css";

interface Props {
  onDone: () => void;
}

export default function IntroScene({ onDone }: Props) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const flashRef   = useRef<HTMLDivElement>(null);
  const engineRef  = useRef<IntroEngine | null>(null);

  useEffect(() => {
    const canvas   = canvasRef.current!;
    const flashDiv = flashRef.current!;

    // Mount engine
    engineRef.current = new IntroEngine(canvas, flashDiv, onDone);

    // Skip handlers
    const onKey   = () => engineRef.current?.skip();
    const onClick = () => engineRef.current?.skip();
    window.addEventListener("keydown",  onKey);
    window.addEventListener("touchend", onClick);

    return () => {
      window.removeEventListener("keydown",  onKey);
      window.removeEventListener("touchend", onClick);
      engineRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="intro-root" onClick={() => engineRef.current?.skip()}>
      {/* Three.js canvas */}
      <canvas ref={canvasRef} className="intro-canvas" />

      {/* White flash overlay */}
      <div ref={flashRef} className="intro-flash" />

      {/* Skip hint */}
      <div className="intro-skip">
        TAP TO SKIP
      </div>
    </div>
  );
}
