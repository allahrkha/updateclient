import * as THREE from "three";
import type { Character } from "./Character";

// ─── Accuracy tiers ──────────────────────────────────────────────────────────

export type AccuracyTier = "perfect" | "good" | "partial" | "poor";

export interface CamouflageResult {
  accuracy:    number;        // 0–100
  tier:        AccuracyTier;
  blendColor:  THREE.Color;   // sampled surface color
  deltaRGB:    number;        // raw color distance (0–1)
}

export interface CamouflageCallbacks {
  onBlend?:    (result: CamouflageResult) => void;
  onAccuracy?: (pct: number, tier: AccuracyTier) => void;
}

// ─── Config ───────────────────────────────────────────────────────────────────

interface CamouflageConfig {
  blendSpeed:      number;   // lerp factor per frame (default 0.06)
  sampleRadius:    number;   // how many rays to cast for sampling (default 5)
  cooldownMs:      number;   // ms between blend activations (default 800)
  perfectThresh:   number;   // accuracy % for "perfect" (default 90)
  goodThresh:      number;   // accuracy % for "good"    (default 70)
  partialThresh:   number;   // accuracy % for "partial" (default 45)
}

const DEFAULT_CONFIG: CamouflageConfig = {
  blendSpeed:    0.06,
  sampleRadius:  5,
  cooldownMs:    800,
  perfectThresh: 90,
  goodThresh:    70,
  partialThresh: 45,
};

// ─── CamouflageSystem ────────────────────────────────────────────────────────

export class CamouflageSystem {
  private config: CamouflageConfig;
  private callbacks: CamouflageCallbacks;

  private raycaster = new THREE.Raycaster();
  private scene: THREE.Scene;
  private collidables: THREE.Object3D[];

  private currentColor  = new THREE.Color(0x43e97b);
  private targetColor   = new THREE.Color(0x43e97b);
  private isBlending    = false;
  private lastBlendTime = 0;

  private currentAccuracy = 0;
  private currentTier: AccuracyTier = "poor";

  // Offsets for multi-ray sampling (spread pattern)
  private readonly SAMPLE_OFFSETS: [number, number][] = [
    [0,    0],    // center
    [0.4,  0],    // right
    [-0.4, 0],    // left
    [0,    0.4],  // forward
    [0,   -0.4],  // back
  ];

  constructor(
    scene: THREE.Scene,
    collidables: THREE.Object3D[],
    config: Partial<CamouflageConfig> = {},
    callbacks: CamouflageCallbacks = {},
  ) {
    this.scene       = scene;
    this.collidables = collidables;
    this.config      = { ...DEFAULT_CONFIG, ...config };
    this.callbacks   = callbacks;
  }

  // ── Activate blend ────────────────────────────────────────────────────────

  activate(characterPos: THREE.Vector3): CamouflageResult | null {
    const now = performance.now();
    if (now - this.lastBlendTime < this.config.cooldownMs) return null;
    this.lastBlendTime = now;

    const sampledColor = this.sampleSurface(characterPos);
    if (!sampledColor) return null;

    this.targetColor.copy(sampledColor);
    this.isBlending = true;

    const result = this.buildResult(sampledColor);
    this.currentAccuracy = result.accuracy;
    this.currentTier     = result.tier;

    this.callbacks.onBlend?.(result);
    this.callbacks.onAccuracy?.(result.accuracy, result.tier);

    return result;
  }

  // ── Per-frame update (smooth color lerp) ──────────────────────────────────

  update(character: Character) {
    if (!this.isBlending) return;

    // Lerp character body color toward target
    this.currentColor.lerp(this.targetColor, this.config.blendSpeed);
    character.setBodyColor(this.currentColor);

    // Stop lerping when close enough
    const dr = this.currentColor.r - this.targetColor.r;
    const dg = this.currentColor.g - this.targetColor.g;
    const db = this.currentColor.b - this.targetColor.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < 0.002) {
      this.currentColor.copy(this.targetColor);
      character.setBodyColor(this.currentColor);
      this.isBlending = false;
    }
  }

  // ── Multi-ray surface sampling ────────────────────────────────────────────

  private sampleSurface(origin: THREE.Vector3): THREE.Color | null {
    const colors: THREE.Color[] = [];
    const rayOrigin = origin.clone().add(new THREE.Vector3(0, 5, 0));

    for (const [ox, oz] of this.SAMPLE_OFFSETS.slice(0, this.config.sampleRadius)) {
      const dir = new THREE.Vector3(ox * 0.1, -1, oz * 0.1).normalize();
      this.raycaster.set(rayOrigin, dir);

      const hits = this.raycaster.intersectObjects(this.collidables, true);
      if (hits.length === 0) continue;

      const mesh = hits[0].object as THREE.Mesh;
      const mat  = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;

      if (mat instanceof THREE.MeshStandardMaterial && mat.color) {
        colors.push(mat.color.clone());
      } else if (mat instanceof THREE.MeshBasicMaterial && mat.color) {
        colors.push(mat.color.clone());
      }
    }

    if (colors.length === 0) return new THREE.Color(0xff69b4); // fallback: candy pink

    // Average all sampled colors
    const avg = new THREE.Color(0, 0, 0);
    colors.forEach((c) => { avg.r += c.r; avg.g += c.g; avg.b += c.b; });
    avg.r /= colors.length;
    avg.g /= colors.length;
    avg.b /= colors.length;

    return avg;
  }

  // ── Accuracy formula ──────────────────────────────────────────────────────

  private buildResult(surfaceColor: THREE.Color): CamouflageResult {
    // Color distance in linear RGB space (0 = identical, ~1.73 = max)
    const dr2 = this.currentColor.r - surfaceColor.r;
    const dg2 = this.currentColor.g - surfaceColor.g;
    const db2 = this.currentColor.b - surfaceColor.b;
    const deltaRGB = Math.sqrt(dr2 * dr2 + dg2 * dg2 + db2 * db2);

    // Normalize to 0–1 (max meaningful distance ~0.9 for saturated colors)
    const normalized = Math.min(1, deltaRGB / 0.9);

    // Invert: 0 delta = 100% accuracy
    const rawAccuracy = Math.round((1 - normalized) * 100);

    // Add some variance to make it feel natural (±5%)
    const variance = (Math.random() - 0.5) * 10;
    const accuracy = Math.max(0, Math.min(100, rawAccuracy + variance));

    const tier = this.getTier(accuracy);

    return {
      accuracy,
      tier,
      blendColor: surfaceColor.clone(),
      deltaRGB,
    };
  }

  private getTier(accuracy: number): AccuracyTier {
    if (accuracy >= this.config.perfectThresh) return "perfect";
    if (accuracy >= this.config.goodThresh)    return "good";
    if (accuracy >= this.config.partialThresh) return "partial";
    return "poor";
  }

  // ── Passive accuracy check (called each tick for hunter detection) ─────────

  checkCurrentAccuracy(characterPos: THREE.Vector3): number {
    const surfaceColor = this.sampleSurface(characterPos);
    if (!surfaceColor) return this.currentAccuracy;

    const result = this.buildResult(surfaceColor);
    this.currentAccuracy = result.accuracy;
    this.currentTier     = result.tier;
    this.callbacks.onAccuracy?.(result.accuracy, result.tier);
    return result.accuracy;
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getAccuracy():     number        { return this.currentAccuracy; }
  getTierState():    AccuracyTier  { return this.currentTier; }
  getCurrentColor(): THREE.Color   { return this.currentColor.clone(); }
  isActive():        boolean       { return this.isBlending; }
  canBlend():        boolean       {
    return performance.now() - this.lastBlendTime >= this.config.cooldownMs;
  }

  /** Serializable color for network sync */
  getColorSync() {
    return { r: this.currentColor.r, g: this.currentColor.g, b: this.currentColor.b };
  }

  /** Apply a color received from the network (remote player) */
  applyRemoteColor(r: number, g: number, b: number) {
    this.targetColor.setRGB(r, g, b);
    this.isBlending = true;
  }

  // ── Reset ─────────────────────────────────────────────────────────────────

  reset() {
    this.currentColor.set(0x43e97b);
    this.targetColor.set(0x43e97b);
    this.isBlending        = false;
    this.lastBlendTime     = 0;
    this.currentAccuracy   = 0;
    this.currentTier       = "poor";
  }
}
