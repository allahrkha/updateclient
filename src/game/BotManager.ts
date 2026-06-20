import * as THREE from "three";
import { BotController, BotRole, Difficulty } from "./BotController";

// ─── Practice mode presets ────────────────────────────────────────────────────

export interface PracticeConfig {
  chameleonBots: number;   // how many chameleon bots
  hunterBots:    number;   // how many hunter bots
  difficulty:    Difficulty;
}

export const PRACTICE_PRESETS: Record<string, PracticeConfig> = {
  easy:   { chameleonBots: 3, hunterBots: 1, difficulty: "easy"   },
  medium: { chameleonBots: 5, hunterBots: 2, difficulty: "medium" },
  hard:   { chameleonBots: 8, hunterBots: 3, difficulty: "hard"   },
};

// ─── Spawn positions ──────────────────────────────────────────────────────────

const CHAMELEON_SPAWNS = [
  new THREE.Vector3( 8, 0,  8), new THREE.Vector3(-8, 0,  8),
  new THREE.Vector3( 8, 0, -8), new THREE.Vector3(-8, 0, -8),
  new THREE.Vector3(15, 0,  4), new THREE.Vector3(-15,0,  4),
  new THREE.Vector3( 4, 0, 15), new THREE.Vector3(-4, 0, 15),
];

const HUNTER_SPAWNS = [
  new THREE.Vector3( 2, 0,  0), new THREE.Vector3(-2, 0,  0),
  new THREE.Vector3( 0, 0,  2), new THREE.Vector3( 0, 0, -2),
];

// ─── BotManager ──────────────────────────────────────────────────────────────

export interface BotCallbacks {
  onBotEliminated?:  (botId: string, byPlayer: boolean) => void;
  onPlayerTagged?:   (byBotId: string) => void;
  onAllEliminated?:  () => void;    // all chameleons caught
  onHuntersGone?:    () => void;    // (future: all hunters eliminated)
}

export class BotManager {
  private bots   = new Map<string, BotController>();
  private scene:   THREE.Scene;
  private config:  PracticeConfig;
  private callbacks: BotCallbacks;

  private botIdCounter = 0;

  constructor(scene: THREE.Scene, config: PracticeConfig, callbacks: BotCallbacks = {}) {
    this.scene     = scene;
    this.config    = config;
    this.callbacks = callbacks;
  }

  // ── Spawn all bots ────────────────────────────────────────────────────────

  spawnBots() {
    // Chameleon bots
    for (let i = 0; i < this.config.chameleonBots; i++) {
      const id    = `bot-chameleon-${this.botIdCounter++}`;
      const spawn = CHAMELEON_SPAWNS[i % CHAMELEON_SPAWNS.length].clone()
        .add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2));
      const bot = new BotController(id, "chameleon", this.config.difficulty, this.scene, spawn);
      this.bots.set(id, bot);
    }

    // Hunter bots
    for (let i = 0; i < this.config.hunterBots; i++) {
      const id    = `bot-hunter-${this.botIdCounter++}`;
      const spawn = HUNTER_SPAWNS[i % HUNTER_SPAWNS.length].clone();
      const bot = new BotController(id, "hunter", this.config.difficulty, this.scene, spawn);
      this.bots.set(id, bot);
    }

    console.log(`[BOTS] Spawned ${this.config.chameleonBots} chameleons + ${this.config.hunterBots} hunters (${this.config.difficulty})`);
  }

  // ── Per-frame update ──────────────────────────────────────────────────────

  update(delta: number, playerPos: THREE.Vector3, phase: string) {
    if (phase === "waiting") return;

    const allBotPositions = Array.from(this.bots.values()).map((b) => b.position.clone());

    this.bots.forEach((bot) => {
      bot.update(delta, playerPos, allBotPositions);

      // Hunter bot tags the player
      if (bot.role === "hunter" && bot.isHunterInTagRange(playerPos)) {
        if (bot.currentState === "chase" || bot.currentState === "tag") {
          this.callbacks.onPlayerTagged?.(bot.id);
        }
      }
    });
  }

  // ── Eliminate a chameleon bot (called when player tags it) ───────────────

  eliminateBot(botId: string): boolean {
    const bot = this.bots.get(botId);
    if (!bot || bot.role !== "chameleon") return false;

    bot.dispose(this.scene);
    this.bots.delete(botId);
    this.callbacks.onBotEliminated?.(botId, true);

    // Check if all chameleons caught
    const chameleonsLeft = this.getChameleonCount();
    if (chameleonsLeft === 0) {
      this.callbacks.onAllEliminated?.();
    }

    return true;
  }

  // ── Get nearest bot to a position (for player tag raycast) ───────────────

  getNearestChameleon(pos: THREE.Vector3, maxDist: number): BotController | null {
    let nearest: BotController | null = null;
    let nearestDist = maxDist;

    this.bots.forEach((bot) => {
      if (bot.role !== "chameleon") return;
      const d = bot.position.distanceTo(pos);
      if (d < nearestDist) {
        nearest     = bot;
        nearestDist = d;
      }
    });

    return nearest;
  }

  // ── Get all chameleon meshes (for detection system registration) ──────────

  registerWithDetectionSystem(
    registerFn: (id: string, mesh: THREE.Object3D, getAccuracy: () => number) => void,
  ) {
    this.bots.forEach((bot) => {
      if (bot.role === "chameleon") {
        // Chameleon bots have random accuracy based on their state
        registerFn(bot.id, bot.mesh, () => {
          if (bot.currentState === "blend") return 70 + Math.random() * 25; // 70-95%
          if (bot.currentState === "hide")  return 40 + Math.random() * 30; // 40-70%
          return 10 + Math.random() * 30;                                    // 10-40%
        });
      }
    });
  }

  // ── Register bots with RoundManager ───────────────────────────────────────

  registerWithRoundManager(addPlayerFn: (id: string, role: "chameleon" | "hunter") => void) {
    this.bots.forEach((bot) => addPlayerFn(bot.id, bot.role));
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getChameleonCount() {
    let count = 0;
    this.bots.forEach((b) => { if (b.role === "chameleon") count++; });
    return count;
  }

  getHunterCount() {
    let count = 0;
    this.bots.forEach((b) => { if (b.role === "hunter") count++; });
    return count;
  }

  getBotById(id: string) { return this.bots.get(id); }
  getAllBots()            { return Array.from(this.bots.values()); }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  dispose() {
    this.bots.forEach((bot) => bot.dispose(this.scene));
    this.bots.clear();
  }
}
