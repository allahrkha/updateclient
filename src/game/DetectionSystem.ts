import * as THREE from "three";

// ─── Types ────────────────────────────────────────────────────────────────────

export type DetectionResult =
  | { hit: true;  playerId: string; accuracy: number; visibilityScore: number }
  | { hit: false; reason: "miss" | "cooldown" | "phase-locked" };

export interface DetectionCallbacks {
  onTargetFound?:    (playerId: string, visibilityScore: number) => void;
  onTargetLost?:     () => void;
  onEliminate?:      (playerId: string) => void;
  onMissPenalty?:    (cooldownMs: number) => void;
  onAimChange?:      (isAiming: boolean, targetDetected: boolean) => void;
}

interface DetectionConfig {
  maxRange:        number;   // max raycast distance (default 30)
  missCooldownMs:  number;   // penalty after missing (default 2000ms)
  hitCooldownMs:   number;   // cooldown after hit (default 500ms)
  fovAngle:        number;   // field of view cone in degrees (default 15)
  minVisibility:   number;   // min visibility to register a hit 0–1 (default 0.15)
}

const DEFAULT_CONFIG: DetectionConfig = {
  maxRange:       30,
  missCooldownMs: 2000,
  hitCooldownMs:  500,
  fovAngle:       15,
  minVisibility:  0.15,
};

// ─── Registered chameleon (tracked by the system) ────────────────────────────

interface TrackedChameleon {
  id:         string;
  mesh:       THREE.Object3D;
  getAccuracy: () => number;   // live camouflage accuracy 0–100
}

// ─── DetectionSystem ─────────────────────────────────────────────────────────

export class DetectionSystem {
  private config:    DetectionConfig;
  private callbacks: DetectionCallbacks;

  private raycaster      = new THREE.Raycaster();
  private camera:          THREE.Camera;
  private scene:           THREE.Scene;

  private chameleons     = new Map<string, TrackedChameleon>();
  private lastActionTime = 0;
  private inCooldown     = false;
  private cooldownEnd    = 0;
  private phaseLocked    = false;   // true during hide phase

  // Aim state (for crosshair UI)
  private isAiming       = false;
  private targetInSight  = false;
  private highlightedId: string | null = null;

  // Passive scan timer
  private lastScanTime = 0;
  private readonly SCAN_INTERVAL_MS = 80; // ~12 scans/sec

  constructor(
    camera: THREE.Camera,
    scene:  THREE.Scene,
    config:    Partial<DetectionConfig>   = {},
    callbacks: DetectionCallbacks = {},
  ) {
    this.camera    = camera;
    this.scene     = scene;
    this.config    = { ...DEFAULT_CONFIG, ...config };
    this.callbacks = callbacks;
  }

  // ── Register / remove chameleons ──────────────────────────────────────────

  registerChameleon(id: string, mesh: THREE.Object3D, getAccuracy: () => number) {
    this.chameleons.set(id, { id, mesh, getAccuracy });
  }

  unregisterChameleon(id: string) {
    this.chameleons.delete(id);
    if (this.highlightedId === id) {
      this.highlightedId = null;
      this.targetInSight = false;
      this.callbacks.onAimChange?.(this.isAiming, false);
    }
  }

  // ── Phase lock (hunters can't tag during hide phase) ──────────────────────

  setHunterLocked(locked: boolean) {
    this.phaseLocked = locked;
  }

  // ── Per-frame passive scan (detects if crosshair overlaps a chameleon) ────

  update() {
    const now = performance.now();

    // Update cooldown state
    if (this.inCooldown && now >= this.cooldownEnd) {
      this.inCooldown = false;
    }

    // Passive scan at reduced rate
    if (now - this.lastScanTime < this.SCAN_INTERVAL_MS) return;
    this.lastScanTime = now;

    const result = this.castRay();

    if (result.type === "chameleon") {
      const wasTarget = this.targetInSight;
      this.targetInSight  = true;
      this.highlightedId  = result.id;
      this.isAiming       = true;

      if (!wasTarget) {
        this.callbacks.onTargetFound?.(result.id, result.visibilityScore);
        this.callbacks.onAimChange?.(true, true);
      }
    } else {
      if (this.targetInSight) {
        this.targetInSight  = false;
        this.highlightedId  = null;
        this.callbacks.onTargetLost?.();
        this.callbacks.onAimChange?.(true, false);
      }
    }
  }

  // ── Primary action: attempt to tag (click / tap) ──────────────────────────

  attemptTag(): DetectionResult {
    if (this.phaseLocked)   return { hit: false, reason: "phase-locked" };
    if (this.inCooldown)    return { hit: false, reason: "cooldown" };

    const result = this.castRay();

    if (result.type === "chameleon") {
      const chameleon = this.chameleons.get(result.id)!;
      const accuracy  = chameleon.getAccuracy(); // 0–100 (camouflage quality)

      // Higher accuracy = harder to detect
      // Visibility = inverse of camouflage effectiveness
      const visScore = result.visibilityScore;

      // Must exceed minimum visibility threshold to register a hit
      if (visScore < this.config.minVisibility) {
        // Too well hidden — counts as miss
        return this.handleMiss();
      }

      // Hit confirmed!
      this.applyCooldown(this.config.hitCooldownMs);
      this.callbacks.onEliminate?.(result.id);
      this.chameleons.delete(result.id);
      this.highlightedId = null;
      this.targetInSight = false;

      return {
        hit: true,
        playerId:        result.id,
        accuracy,
        visibilityScore: visScore,
      };
    }

    return this.handleMiss();
  }

  // ── Ray casting ──────────────────────────────────────────────────────────

  private castRay(): { type: "chameleon"; id: string; visibilityScore: number }
                   | { type: "empty" } {

    // Cast from screen center (camera forward)
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera as THREE.PerspectiveCamera);

    const meshes = Array.from(this.chameleons.values()).map((c) => c.mesh);
    if (meshes.length === 0) return { type: "empty" };

    const hits = this.raycaster.intersectObjects(meshes, true);

    if (hits.length === 0 || hits[0].distance > this.config.maxRange) {
      return { type: "empty" };
    }

    // Find which chameleon was hit
    const hitObject = hits[0].object;
    for (const [id, c] of this.chameleons.entries()) {
      if (c.mesh === hitObject || c.mesh.getObjectById(hitObject.id)) {
        const accuracy = c.getAccuracy(); // 0–100

        // Visibility score: 1 = fully visible, 0 = perfectly hidden
        // Adjusted by distance (closer = easier to detect)
        const distanceFactor = 1 - Math.min(1, hits[0].distance / this.config.maxRange);
        const camoFactor     = 1 - accuracy / 100; // high accuracy = low visibility
        const visScore       = Math.max(0, camoFactor + distanceFactor * 0.3);

        return { type: "chameleon", id, visibilityScore: visScore };
      }
    }

    return { type: "empty" };
  }

  // ── Miss penalty ─────────────────────────────────────────────────────────

  private handleMiss(): DetectionResult {
    this.applyCooldown(this.config.missCooldownMs);
    this.callbacks.onMissPenalty?.(this.config.missCooldownMs);
    return { hit: false, reason: "miss" };
  }

  private applyCooldown(ms: number) {
    this.inCooldown  = true;
    this.cooldownEnd = performance.now() + ms;
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getIsAiming():      boolean       { return this.isAiming; }
  getTargetInSight(): boolean       { return this.targetInSight; }
  getHighlightedId(): string | null { return this.highlightedId; }
  getIsInCooldown():  boolean       { return this.inCooldown; }
  getCooldownPct():   number {
    if (!this.inCooldown) return 1;
    const elapsed = performance.now() - (this.cooldownEnd - this.config.missCooldownMs);
    return Math.min(1, elapsed / this.config.missCooldownMs);
  }

  getState() {
    return {
      isAiming:      this.isAiming,
      targetInSight: this.targetInSight,
      highlightedId: this.highlightedId,
      inCooldown:    this.inCooldown,
      cooldownPct:   this.getCooldownPct(),
      phaseLocked:   this.phaseLocked,
    };
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  reset() {
    this.chameleons.clear();
    this.inCooldown    = false;
    this.phaseLocked   = false;
    this.targetInSight = false;
    this.highlightedId = null;
    this.isAiming      = false;
  }
}
