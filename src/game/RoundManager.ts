// ─── Round phases ─────────────────────────────────────────────────────────────
export type RoundPhase = "waiting" | "hide" | "hunt" | "ended";
export type Winner = "chameleons" | "hunters" | null;

export interface RoundConfig {
  hidePhaseDuration: number;   // seconds (default 20)
  huntPhaseDuration: number;   // seconds (default 180)
  totalChameleons:   number;
  totalHunters:      number;
}

export interface RoundCallbacks {
  onPhaseChange?:     (phase: RoundPhase, timeLeft: number) => void;
  onTick?:            (phase: RoundPhase, timeLeft: number) => void;
  onPlayerEliminated?:(playerId: string, remaining: number) => void;
  onRoundEnd?:        (winner: Winner) => void;
  onAnnounce?:        (message: string) => void;
}

const DEFAULT_CONFIG: RoundConfig = {
  hidePhaseDuration: 20,
  huntPhaseDuration: 180,
  totalChameleons:   0,
  totalHunters:      0,
};

// ─── RoundManager ────────────────────────────────────────────────────────────

export class RoundManager {
  private config: RoundConfig;
  private callbacks: RoundCallbacks;

  private phase: RoundPhase = "waiting";
  private timeLeft = 0;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  private chameléonsAlive: Set<string> = new Set();
  private huntersAlive:    Set<string> = new Set();
  private winner: Winner = null;

  constructor(config: Partial<RoundConfig> = {}, callbacks: RoundCallbacks = {}) {
    this.config    = { ...DEFAULT_CONFIG, ...config };
    this.callbacks = callbacks;
  }

  // ── Setup ─────────────────────────────────────────────────────────────────

  /** Register players before starting. Call for each player with their role. */
  addPlayer(playerId: string, role: "chameleon" | "hunter") {
    if (role === "chameleon") this.chameléonsAlive.add(playerId);
    else                      this.huntersAlive.add(playerId);
  }

  removePlayer(playerId: string) {
    this.chameléonsAlive.delete(playerId);
    this.huntersAlive.delete(playerId);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  start() {
    if (this.phase !== "waiting") return;
    this.transitionTo("hide");
  }

  reset() {
    this.stop();
    this.phase            = "waiting";
    this.timeLeft         = 0;
    this.winner           = null;
    this.chameléonsAlive.clear();
    this.huntersAlive.clear();
  }

  private stop() {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // ── Phase transitions ─────────────────────────────────────────────────────

  private transitionTo(phase: RoundPhase) {
    this.stop();
    this.phase = phase;

    switch (phase) {
      case "hide":
        this.timeLeft = this.config.hidePhaseDuration;
        this.callbacks.onAnnounce?.("HIDE! Find your spot before hunters arrive!");
        break;
      case "hunt":
        this.timeLeft = this.config.huntPhaseDuration;
        this.callbacks.onAnnounce?.("HUNTERS RELEASED! The hunt begins!");
        break;
      case "ended":
        this.callbacks.onAnnounce?.(
          this.winner === "hunters" ? "HUNTERS WIN!" : "CHAMELEONS WIN!"
        );
        this.callbacks.onRoundEnd?.(this.winner);
        return; // no tick needed
      default:
        return;
    }

    this.callbacks.onPhaseChange?.(this.phase, this.timeLeft);

    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  // ── Tick (called every second) ────────────────────────────────────────────

  private tick() {
    this.timeLeft = Math.max(0, this.timeLeft - 1);
    this.callbacks.onTick?.(this.phase, this.timeLeft);

    // 1-minute warning during hunt
    if (this.phase === "hunt" && this.timeLeft === 60) {
      this.callbacks.onAnnounce?.("ONE MINUTE REMAINING!");
    }

    if (this.timeLeft <= 0) {
      this.handleTimerEnd();
    }
  }

  private handleTimerEnd() {
    if (this.phase === "hide") {
      this.transitionTo("hunt");
    } else if (this.phase === "hunt") {
      // Timer ran out → chameleons survived → they win
      this.winner = "chameleons";
      this.transitionTo("ended");
    }
  }

  // ── Elimination ───────────────────────────────────────────────────────────

  /** Call when a hunter tags a chameleon. Returns true if the round ends. */
  eliminateChameleon(playerId: string): boolean {
    if (!this.chameléonsAlive.has(playerId)) return false;
    this.chameléonsAlive.delete(playerId);

    const remaining = this.chameléonsAlive.size;
    this.callbacks.onPlayerEliminated?.(playerId, remaining);

    if (remaining === 0) {
      this.winner = "hunters";
      this.transitionTo("ended");
      return true;
    }
    return false;
  }

  /** Call when a chameleon escapes a hunter (optional game mode). */
  eliminateHunter(playerId: string): boolean {
    if (!this.huntersAlive.has(playerId)) return false;
    this.huntersAlive.delete(playerId);
    if (this.huntersAlive.size === 0) {
      this.winner = "chameleons";
      this.transitionTo("ended");
      return true;
    }
    return false;
  }

  // ── Win condition check (call from server or game loop) ──────────────────

  checkWinConditions(): Winner {
    if (this.phase !== "hunt") return null;
    if (this.chameléonsAlive.size === 0) {
      this.winner = "hunters";
      this.transitionTo("ended");
    }
    return this.winner;
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getPhase():              RoundPhase { return this.phase; }
  getTimeLeft():           number     { return this.timeLeft; }
  getWinner():             Winner     { return this.winner; }
  getChameleonsAlive():    number     { return this.chameléonsAlive.size; }
  getHuntersAlive():       number     { return this.huntersAlive.size; }
  isHunterLocked():        boolean    { return this.phase === "waiting" || this.phase === "hide"; }
  isChameleonLocked():     boolean    { return this.phase === "waiting"; }

  getState() {
    return {
      phase:             this.phase,
      timeLeft:          this.timeLeft,
      winner:            this.winner,
      chameleonsAlive:   this.chameléonsAlive.size,
      huntersAlive:      this.huntersAlive.size,
      isHunterLocked:    this.isHunterLocked(),
    };
  }

  // ── Update config mid-round ───────────────────────────────────────────────

  updateConfig(config: Partial<RoundConfig>) {
    this.config = { ...this.config, ...config };
  }

  updateCallbacks(callbacks: Partial<RoundCallbacks>) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }
}
