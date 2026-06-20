import { motion } from "framer-motion";
import { useState } from "react";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";

const languages = ["English", "Español", "Français", "Deutsch", "日本語", "Türkçe"];

export default function SettingsScreen() {
  const { settings, setSettings, setScreen } = useGame();
  const [local, setLocal] = useState({ ...settings });

  const save = () => { setSettings(local); setScreen("main-menu"); };
  const reset = () => setLocal({ musicVolume: 80, sfxVolume: 100, sensitivity: 50, graphicsQuality: "high", language: "English" });

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 overflow-y-auto">
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button onClick={() => setScreen("main-menu")} className="text-white/60 hover:text-white text-2xl">←</button>
        <h2 className="font-game text-white text-2xl">Settings</h2>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col gap-6 pb-8"
      >
        {/* Audio */}
        <Section title="🔊 Audio">
          <Slider label="Music Volume" value={local.musicVolume} onChange={(v) => setLocal((s) => ({ ...s, musicVolume: v }))} />
          <Slider label="SFX Volume" value={local.sfxVolume} onChange={(v) => setLocal((s) => ({ ...s, sfxVolume: v }))} />
        </Section>

        {/* Controls */}
        <Section title="🕹️ Controls">
          <Slider label="Sensitivity" value={local.sensitivity} onChange={(v) => setLocal((s) => ({ ...s, sensitivity: v }))} />
        </Section>

        {/* Graphics */}
        <Section title="🎨 Graphics">
          <p className="text-white/60 text-sm font-body mb-2">Quality</p>
          <div className="flex gap-2">
            {(["low", "medium", "high"] as const).map((q) => (
              <button
                key={q}
                onClick={() => setLocal((s) => ({ ...s, graphicsQuality: q }))}
                className={`flex-1 py-2 rounded-xl font-body text-sm capitalize transition-all
                  ${local.graphicsQuality === q ? "bg-primary text-white" : "bg-white/10 text-white/50"}`}
              >
                {q}
              </button>
            ))}
          </div>
        </Section>

        {/* Language */}
        <Section title="🌐 Language">
          <div className="grid grid-cols-3 gap-2">
            {languages.map((lang) => (
              <button
                key={lang}
                onClick={() => setLocal((s) => ({ ...s, language: lang }))}
                className={`py-2 rounded-xl font-body text-sm transition-all
                  ${local.language === lang ? "bg-primary text-white" : "bg-white/10 text-white/50"}`}
              >
                {lang}
              </button>
            ))}
          </div>
        </Section>

        <div className="flex gap-3">
          <Button variant="ghost" size="lg" fullWidth onClick={reset}>Reset</Button>
          <Button variant="accent" size="lg" fullWidth onClick={save}>Save ✓</Button>
        </div>
      </motion.div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-white/10 rounded-3xl p-4">
      <h3 className="font-game text-white text-base mb-3">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex justify-between text-sm font-body text-white/60 mb-1">
        <span>{label}</span><span className="text-white">{value}%</span>
      </div>
      <input
        type="range" min={0} max={100} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}
