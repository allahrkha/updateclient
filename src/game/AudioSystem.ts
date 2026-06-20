// ─── AudioSystem — Web Audio API ─────────────────────────────────────────────
// All audio is procedurally generated — no external files required.
// Mobile safe: AudioContext is created & resumed on first user interaction.

export type SFXName =
  | "blend"        // chameleon blends into surface
  | "detection"    // hunter spots a chameleon
  | "eliminate"    // chameleon eliminated
  | "miss"         // hunter misses a tag
  | "jump"         // player jumps
  | "land"         // player lands
  | "countdown"    // 3-2-1 beep
  | "roundStart"   // hunt phase begins
  | "roundEnd"     // round over
  | "victory"      // local player wins
  | "defeat"       // local player loses
  | "levelUp"      // level up popup
  | "uiClick"      // button click
  | "uiHover"      // button hover
  | "playerJoin";  // player joins lobby

interface AudioConfig {
  musicVolume: number;   // 0–1
  sfxVolume:   number;   // 0–1
  enabled:     boolean;
}

export class AudioSystem {
  private ctx:          AudioContext | null = null;
  private masterGain:   GainNode | null = null;
  private musicGain:    GainNode | null = null;
  private sfxGain:      GainNode | null = null;
  private musicNodes:   AudioNode[] = [];
  private unlocked      = false;
  private config: AudioConfig = { musicVolume: 0.6, sfxVolume: 0.85, enabled: true };

  // ── Init (call on first user gesture) ────────────────────────────────────

  private ensureContext(): AudioContext | null {
    if (!this.config.enabled) return null;
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.config.musicVolume;
        this.musicGain.connect(this.masterGain);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.config.sfxVolume;
        this.sfxGain.connect(this.masterGain);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    if (this.unlocked) return;
    const ctx = this.ensureContext();
    if (ctx) this.unlocked = true;
  }

  // ── Master controls ───────────────────────────────────────────────────────

  setMusicVolume(v: number) {
    this.config.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(v, this.ctx!.currentTime, 0.1);
  }

  setSFXVolume(v: number) {
    this.config.sfxVolume = v;
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(v, this.ctx!.currentTime, 0.1);
  }

  setEnabled(v: boolean) {
    this.config.enabled = v;
    if (!v) this.stopMusic();
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  private now() { return this.ctx?.currentTime ?? 0; }

  private osc(
    freq: number, type: OscillatorType, duration: number,
    gainVal: number, destination: GainNode,
    attack = 0.01, release = 0.1,
  ) {
    const ctx = this.ctx!;
    const g   = ctx.createGain();
    const o   = ctx.createOscillator();
    o.type      = type;
    o.frequency.setValueAtTime(freq, this.now());
    g.gain.setValueAtTime(0, this.now());
    g.gain.linearRampToValueAtTime(gainVal, this.now() + attack);
    g.gain.setTargetAtTime(0, this.now() + duration - release, release / 3);
    o.connect(g);
    g.connect(destination);
    o.start(this.now());
    o.stop(this.now() + duration + 0.05);
  }

  private noise(duration: number, gainVal: number, destination: GainNode, filterFreq = 2000) {
    const ctx    = this.ctx!;
    const size   = ctx.sampleRate * duration;
    const buf    = ctx.createBuffer(1, size, ctx.sampleRate);
    const data   = buf.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src    = ctx.createBufferSource();
    src.buffer   = buf;
    const filter = ctx.createBiquadFilter();
    filter.type  = "bandpass";
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, this.now());
    g.gain.exponentialRampToValueAtTime(0.001, this.now() + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(destination);
    src.start(this.now());
  }

  // ── SFX ──────────────────────────────────────────────────────────────────

  playSFX(name: SFXName) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const sfx = this.sfxGain;
    const t = this.now();

    switch (name) {

      // 🎨 Blend — rising shimmer
      case "blend": {
        [220, 330, 440, 660, 880].forEach((f, i) => {
          setTimeout(() => this.osc(f, "sine", 0.18, 0.22, sfx, 0.01, 0.12), i * 50);
        });
        this.noise(0.35, 0.08, sfx, 1500);
        break;
      }

      // 🔍 Detection — sharp stinger
      case "detection": {
        this.osc(880, "square", 0.08, 0.3, sfx, 0.005, 0.05);
        setTimeout(() => this.osc(660, "square", 0.12, 0.25, sfx, 0.005, 0.08), 90);
        break;
      }

      // ⚔️ Eliminate — dramatic hit
      case "eliminate": {
        this.osc(120, "sawtooth", 0.3, 0.4, sfx, 0.005, 0.25);
        this.noise(0.25, 0.3, sfx, 800);
        setTimeout(() => this.osc(60, "sine", 0.4, 0.35, sfx, 0.01, 0.35), 50);
        break;
      }

      // ❌ Miss — low thud + buzz
      case "miss": {
        this.osc(180, "sawtooth", 0.15, 0.3, sfx, 0.005, 0.12);
        this.noise(0.12, 0.2, sfx, 400);
        break;
      }

      // ⬆️ Jump — spring pop
      case "jump": {
        const g = ctx.createGain();
        const o = ctx.createOscillator();
        g.connect(sfx);
        o.connect(g);
        o.type = "sine";
        o.frequency.setValueAtTime(220, t);
        o.frequency.exponentialRampToValueAtTime(440, t + 0.12);
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        o.start(t); o.stop(t + 0.22);
        break;
      }

      // 💥 Land — soft thud
      case "land": {
        this.noise(0.1, 0.25, sfx, 300);
        this.osc(80, "sine", 0.12, 0.2, sfx, 0.005, 0.1);
        break;
      }

      // ⏰ Countdown beep
      case "countdown": {
        this.osc(660, "sine", 0.15, 0.3, sfx, 0.01, 0.08);
        break;
      }

      // 🚨 Round start — epic hit
      case "roundStart": {
        [60, 90, 120].forEach((f, i) => {
          setTimeout(() => this.osc(f, "sawtooth", 0.5, 0.35, sfx, 0.005, 0.45), i * 80);
        });
        this.noise(0.4, 0.2, sfx, 600);
        setTimeout(() => this.osc(440, "square", 0.2, 0.2, sfx, 0.01, 0.15), 300);
        break;
      }

      // 🏁 Round end — descending fanfare
      case "roundEnd": {
        [880, 660, 440, 330].forEach((f, i) => {
          setTimeout(() => this.osc(f, "sine", 0.25, 0.28, sfx, 0.01, 0.2), i * 120);
        });
        break;
      }

      // 🏆 Victory — ascending arpeggio
      case "victory": {
        const freqs = [261, 329, 392, 523, 659, 784, 1047];
        freqs.forEach((f, i) => {
          setTimeout(() => this.osc(f, "sine", 0.3, 0.25, sfx, 0.01, 0.22), i * 90);
        });
        setTimeout(() => this.noise(0.3, 0.1, sfx, 2000), 100);
        break;
      }

      // 😢 Defeat — descending minor chord
      case "defeat": {
        [392, 349, 294, 220].forEach((f, i) => {
          setTimeout(() => this.osc(f, "triangle", 0.35, 0.2, sfx, 0.02, 0.28), i * 130);
        });
        break;
      }

      // ⬆️ Level up — magical shimmer
      case "levelUp": {
        const lvlFreqs = [523, 659, 784, 1047, 1319];
        lvlFreqs.forEach((f, i) => {
          setTimeout(() => this.osc(f, "sine", 0.2, 0.22, sfx, 0.01, 0.15), i * 70);
        });
        setTimeout(() => this.noise(0.2, 0.06, sfx, 3000), 50);
        break;
      }

      // 🖱️ UI Click — soft tick
      case "uiClick": {
        this.osc(800, "sine", 0.06, 0.18, sfx, 0.005, 0.05);
        break;
      }

      // 🖱️ UI Hover — tiny ting
      case "uiHover": {
        this.osc(1200, "sine", 0.04, 0.08, sfx, 0.005, 0.035);
        break;
      }

      // 👋 Player join — friendly chime
      case "playerJoin": {
        [523, 659].forEach((f, i) => {
          setTimeout(() => this.osc(f, "sine", 0.18, 0.18, sfx, 0.01, 0.14), i * 100);
        });
        break;
      }
    }
  }

  // ── Background Music ──────────────────────────────────────────────────────

  playMenuMusic() {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.stopMusic();
    this.buildAmbientLoop(ctx, this.musicGain);
  }

  playGameMusic() {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.stopMusic();
    this.buildTenseLoop(ctx, this.musicGain);
  }

  stopMusic() {
    this.musicNodes.forEach((n) => {
      try { (n as OscillatorNode).stop?.(); } catch {}
      n.disconnect();
    });
    this.musicNodes = [];
  }

  // ── Ambient menu loop (soft arpeggio) ─────────────────────────────────────
  private buildAmbientLoop(ctx: AudioContext, dest: GainNode) {
    const notes  = [261, 329, 392, 523, 392, 329]; // C major
    const tempo  = 0.45; // seconds per note
    let   noteIdx = 0;

    const g = ctx.createGain();
    g.gain.value = 0.12;
    g.connect(dest);

    const scheduleNext = () => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = notes[noteIdx % notes.length];
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0, ctx.currentTime);
      ng.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.05);
      ng.gain.setTargetAtTime(0, ctx.currentTime + tempo * 0.7, 0.06);
      o.connect(ng);
      ng.connect(g);
      o.start();
      o.stop(ctx.currentTime + tempo);
      this.musicNodes.push(o);
      noteIdx++;
    };

    const id = setInterval(() => {
      if (!this.ctx || this.musicNodes.length === 0) {
        clearInterval(id);
        return;
      }
      scheduleNext();
    }, tempo * 1000);

    // Push a dummy node so stopMusic() doesn't lose the interval reference
    const dummyGain = ctx.createGain();
    dummyGain.gain.value = 0;
    dummyGain.connect(dest);
    this.musicNodes.push(dummyGain);

    scheduleNext();
    (this as any)._menuMusicInterval = id;
  }

  // ── Tense game loop (low drone + beat) ────────────────────────────────────
  private buildTenseLoop(ctx: AudioContext, dest: GainNode) {
    // Drone
    const drone = ctx.createOscillator();
    drone.type = "sawtooth";
    drone.frequency.value = 55;
    const dFilter = ctx.createBiquadFilter();
    dFilter.type = "lowpass";
    dFilter.frequency.value = 200;
    const dGain = ctx.createGain();
    dGain.gain.value = 0.06;
    drone.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(dest);
    drone.start();
    this.musicNodes.push(drone);

    // Pulse beat
    const beatInterval = 0.5;
    const scheduleBeat = () => {
      const size = ctx.sampleRate * 0.05;
      const buf  = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = 0.18;
      src.connect(g);
      g.connect(dest);
      src.start();
      this.musicNodes.push(src);
    };

    const id = setInterval(scheduleBeat, beatInterval * 1000);
    (this as any)._gameMusicInterval = id;
  }

  // ── Voice announcer (Web Speech API) ──────────────────────────────────────

  announce(text: string) {
    if (!("speechSynthesis" in window)) return;
    try {
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate   = 1.1;
      utt.pitch  = 0.85;
      utt.volume = this.config.sfxVolume * 0.9;
      // Prefer a deep voice if available
      const voices = window.speechSynthesis.getVoices();
      const deep   = voices.find((v) => v.name.toLowerCase().includes("david") ||
                                        v.name.toLowerCase().includes("alex")  ||
                                        v.lang === "en-GB");
      if (deep) utt.voice = deep;
      window.speechSynthesis.speak(utt);
    } catch {}
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  dispose() {
    this.stopMusic();
    clearInterval((this as any)._menuMusicInterval);
    clearInterval((this as any)._gameMusicInterval);
    try { this.ctx?.close(); } catch {}
    this.ctx = null;
  }
}

// ── Singleton export ──────────────────────────────────────────────────────────
export const audioSystem = new AudioSystem();
