import * as THREE from "three";

// ─── Bot types & states ───────────────────────────────────────────────────────

export type BotRole    = "chameleon" | "hunter";
export type Difficulty = "easy" | "medium" | "hard";

type ChameleonState = "wander" | "hide" | "blend" | "flee";
type HunterState    = "patrol" | "chase" | "tag"  | "search";
type BotState       = ChameleonState | HunterState;

// ─── Difficulty config ────────────────────────────────────────────────────────

interface DifficultyConfig {
  speed:           number;   // movement speed (units/sec)
  reactionMs:      number;   // ms before reacting to player
  blendFrequency:  number;   // seconds between blend attempts
  sightRange:      number;   // how far hunter can see (units)
  sightAngle:      number;   // FOV in degrees
  tagRange:        number;   // how close to tag
  wanderRadius:    number;   // how far bots wander
}

const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  easy:   { speed: 3.0, reactionMs: 1200, blendFrequency: 8,  sightRange: 10, sightAngle: 60,  tagRange: 2.5, wanderRadius: 8  },
  medium: { speed: 4.5, reactionMs:  700, blendFrequency: 5,  sightRange: 16, sightAngle: 80,  tagRange: 3.0, wanderRadius: 14 },
  hard:   { speed: 7.0, reactionMs:  250, blendFrequency: 3,  sightRange: 24, sightAngle: 100, tagRange: 4.0, wanderRadius: 22 },
};

// ─── Candy World waypoints ────────────────────────────────────────────────────

const HIDE_SPOTS: THREE.Vector3[] = [
  new THREE.Vector3( 8,  0,  8),  new THREE.Vector3(-8,  0,  8),
  new THREE.Vector3( 8,  0, -8),  new THREE.Vector3(-8,  0, -8),
  new THREE.Vector3(15,  0,  4),  new THREE.Vector3(-15, 0,  4),
  new THREE.Vector3( 4,  0, 15),  new THREE.Vector3(-4,  0, 15),
  new THREE.Vector3(20,  0, 10),  new THREE.Vector3(-20, 0, -10),
  new THREE.Vector3(10,  0, -20), new THREE.Vector3(-10, 0, 20),
];

const PATROL_WAYPOINTS: THREE.Vector3[] = [
  new THREE.Vector3(  0, 0,  0),  new THREE.Vector3( 10, 0,  0),
  new THREE.Vector3( 10, 0, 10),  new THREE.Vector3(-10, 0, 10),
  new THREE.Vector3(-10, 0,  0),  new THREE.Vector3(-10, 0,-10),
  new THREE.Vector3( 10, 0,-10),  new THREE.Vector3(  0, 0,-15),
];

// ─── BotController ────────────────────────────────────────────────────────────

export class BotController {
  readonly id:   string;
  readonly role: BotRole;
  mesh: THREE.Group;

  private cfg:     DifficultyConfig;
  private state:   BotState;
  private target:  THREE.Vector3 = new THREE.Vector3();
  private bodyMat: THREE.MeshStandardMaterial;

  // Timers
  private stateTimer    = 0;   // seconds in current state
  private blendTimer    = 0;   // seconds since last blend
  private reactionTimer = 0;   // pending reaction delay (ms)
  private pendingAction: (() => void) | null = null;

  // Patrol
  private waypointIdx = 0;

  // Target player (for hunter chase)
  private chaseTarget: THREE.Vector3 | null = null;

  // Body color (for chameleon blend visual)
  private bodyColor = new THREE.Color(0x43e97b);
  private blendTarget = new THREE.Color(0x43e97b);
  private isBlending  = false;

  constructor(
    id: string,
    role: BotRole,
    difficulty: Difficulty,
    scene: THREE.Scene,
    spawnPos: THREE.Vector3,
  ) {
    this.id   = id;
    this.role = role;
    this.cfg  = DIFFICULTY[difficulty];

    const { group, bodyMat } = this.buildMesh(role);
    this.mesh    = group;
    this.bodyMat = bodyMat;
    this.mesh.position.copy(spawnPos);
    scene.add(this.mesh);

    this.state = role === "chameleon" ? "wander" : "patrol";
    this.pickNewWanderTarget();
    this.waypointIdx = Math.floor(Math.random() * PATROL_WAYPOINTS.length);
  }

  // ── Mesh builder ─────────────────────────────────────────────────────────

  private buildMesh(role: BotRole): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial } {
    const group   = new THREE.Group();
    const color   = role === "hunter" ? 0xff6584 : 0x43e97b;
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2,
      emissive: new THREE.Color(color).multiplyScalar(0.2), emissiveIntensity: 0.3 });

    // Body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 8, 16), bodyMat);
    body.position.y = 0.9;
    body.castShadow = true;

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bodyMat.clone());
    head.position.set(0, 1.72, 0.12);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.09, 6, 6);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.16, 1.80, 0.28);
    eyeR.position.set( 0.16, 1.80, 0.28);

    // Role badge (small dot above head)
    const badge = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      new THREE.MeshBasicMaterial({ color: role === "hunter" ? 0xff4757 : 0x43e97b }),
    );
    badge.position.y = 2.5;

    // BOT label indicator (ring above head)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.25, 0.04, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.5, transparent: true }),
    );
    ring.position.y = 2.8;
    ring.rotation.x = Math.PI / 2;

    group.add(body, head, eyeL, eyeR, badge, ring);
    return { group, bodyMat };
  }

  // ── Main update ──────────────────────────────────────────────────────────

  update(
    delta: number,
    playerPos: THREE.Vector3,
    allBotPositions: THREE.Vector3[],
  ) {
    this.stateTimer  += delta;
    this.blendTimer  += delta;

    // Delayed reaction
    if (this.pendingAction && this.reactionTimer > 0) {
      this.reactionTimer -= delta * 1000;
      if (this.reactionTimer <= 0) {
        this.pendingAction();
        this.pendingAction = null;
      }
    }

    if (this.role === "chameleon") this.updateChameleon(delta, playerPos);
    else                           this.updateHunter(delta, playerPos, allBotPositions);

    // Color lerp for blend effect
    if (this.isBlending) {
      this.bodyColor.lerp(this.blendTarget, 0.05);
      this.bodyMat.color.copy(this.bodyColor);
      this.bodyMat.emissive.copy(this.bodyColor).multiplyScalar(0.2);
      const dr = this.bodyColor.r - this.blendTarget.r;
      const dg = this.bodyColor.g - this.blendTarget.g;
      const db = this.bodyColor.b - this.blendTarget.b;
      if (Math.sqrt(dr*dr + dg*dg + db*db) < 0.005) this.isBlending = false;
    }
  }

  // ── Chameleon AI ─────────────────────────────────────────────────────────

  private updateChameleon(delta: number, hunterPos: THREE.Vector3) {
    const distToHunter = this.mesh.position.distanceTo(hunterPos);

    switch (this.state as ChameleonState) {
      case "wander": {
        this.moveToward(this.target, delta);
        // Reached wander target → pick new one or hide
        if (this.mesh.position.distanceTo(this.target) < 1.0) {
          if (this.stateTimer > 6) {
            this.enterState("hide");
          } else {
            this.pickNewWanderTarget();
          }
        }
        // Hunter nearby → flee or hide
        if (distToHunter < 8) this.react(() => this.enterState("flee"));
        break;
      }

      case "hide": {
        this.moveToward(this.target, delta);
        if (this.mesh.position.distanceTo(this.target) < 0.8) {
          this.enterState("blend");
        }
        if (distToHunter < 5) this.react(() => this.enterState("flee"));
        break;
      }

      case "blend": {
        // Stay still, blend every blendFrequency seconds
        if (this.blendTimer >= this.cfg.blendFrequency) {
          this.blendTimer = 0;
          this.triggerBlend();
        }
        // Hunter very close → flee
        if (distToHunter < 4) this.react(() => this.enterState("flee"));
        // After a while, go back to wander
        if (this.stateTimer > 15) this.enterState("wander");
        break;
      }

      case "flee": {
        // Move away from hunter
        const away = this.mesh.position.clone().sub(hunterPos).normalize().multiplyScalar(15);
        this.target.copy(this.mesh.position).add(away);
        this.clampTarget();
        this.moveToward(this.target, delta, this.cfg.speed * 1.2);
        // Safe distance → hide
        if (distToHunter > 14) this.react(() => this.enterState("hide"));
        break;
      }
    }
  }

  // ── Hunter AI ────────────────────────────────────────────────────────────

  private updateHunter(delta: number, playerPos: THREE.Vector3, _allBots: THREE.Vector3[]) {
    switch (this.state as HunterState) {
      case "patrol": {
        const wp = PATROL_WAYPOINTS[this.waypointIdx % PATROL_WAYPOINTS.length];
        this.moveToward(wp, delta);
        if (this.mesh.position.distanceTo(wp) < 1.5) {
          this.waypointIdx++;
        }
        // Scan for player
        if (this.canSee(playerPos)) {
          this.react(() => {
            this.chaseTarget = playerPos.clone();
            this.enterState("chase");
          });
        }
        break;
      }

      case "chase": {
        if (this.chaseTarget) {
          this.moveToward(playerPos, delta, this.cfg.speed * 1.15);
          this.chaseTarget.copy(playerPos);
        }
        const dist = this.mesh.position.distanceTo(playerPos);
        // In tag range
        if (dist <= this.cfg.tagRange) {
          this.react(() => this.enterState("tag"));
        }
        // Lost sight after 5s chase
        if (!this.canSee(playerPos) && this.stateTimer > 5) {
          this.enterState("search");
        }
        break;
      }

      case "tag": {
        // Hold position briefly (tag animation)
        if (this.stateTimer > 0.4) {
          this.enterState("patrol");
        }
        break;
      }

      case "search": {
        // Wander around last known position
        this.moveToward(this.target, delta);
        if (this.mesh.position.distanceTo(this.target) < 1.5) {
          this.pickNearbySearchTarget();
        }
        // Found player again
        if (this.canSee(playerPos)) {
          this.chaseTarget = playerPos.clone();
          this.enterState("chase");
        }
        // Give up after 8s
        if (this.stateTimer > 8) this.enterState("patrol");
        break;
      }
    }
  }

  // ── State machine helpers ─────────────────────────────────────────────────

  private enterState(state: BotState) {
    this.state      = state;
    this.stateTimer = 0;

    if (state === "hide") {
      // Pick nearest unused hide spot
      const sorted = [...HIDE_SPOTS].sort(
        (a, b) => a.distanceTo(this.mesh.position) - b.distanceTo(this.mesh.position),
      );
      this.target.copy(sorted[0]);
    }
    if (state === "wander") this.pickNewWanderTarget();
    if (state === "search") this.pickNearbySearchTarget();
  }

  private react(action: () => void) {
    if (this.pendingAction) return;
    this.reactionTimer = this.cfg.reactionMs;
    this.pendingAction = action;
  }

  // ── Navigation helpers ────────────────────────────────────────────────────

  private moveToward(pos: THREE.Vector3, delta: number, speed?: number) {
    const s   = speed ?? this.cfg.speed;
    const dir = pos.clone().sub(this.mesh.position).setY(0);
    const dist = dir.length();
    if (dist < 0.1) return;

    dir.normalize();
    this.mesh.position.addScaledVector(dir, Math.min(s * delta, dist));
    // Face movement direction
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    // Keep on ground
    this.mesh.position.y = 0;
  }

  private pickNewWanderTarget() {
    const r     = this.cfg.wanderRadius;
    const angle = Math.random() * Math.PI * 2;
    this.target.set(
      this.mesh.position.x + Math.sin(angle) * r * Math.random(),
      0,
      this.mesh.position.z + Math.cos(angle) * r * Math.random(),
    );
    this.clampTarget();
  }

  private pickNearbySearchTarget() {
    const angle = Math.random() * Math.PI * 2;
    const r     = 5 + Math.random() * 6;
    this.target.set(
      (this.chaseTarget?.x ?? 0) + Math.sin(angle) * r,
      0,
      (this.chaseTarget?.z ?? 0) + Math.cos(angle) * r,
    );
    this.clampTarget();
  }

  private clampTarget() {
    const B = 36;
    this.target.x = Math.max(-B, Math.min(B, this.target.x));
    this.target.z = Math.max(-B, Math.min(B, this.target.z));
    this.target.y = 0;
  }

  // ── Line-of-sight (cone check) ────────────────────────────────────────────

  private canSee(targetPos: THREE.Vector3): boolean {
    const toTarget = targetPos.clone().sub(this.mesh.position).setY(0);
    const dist     = toTarget.length();
    if (dist > this.cfg.sightRange) return false;

    const forward  = new THREE.Vector3(
      Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y),
    );
    const angle    = THREE.MathUtils.radToDeg(forward.angleTo(toTarget.normalize()));
    return angle <= this.cfg.sightAngle / 2;
  }

  // ── Blend (chameleon color cycle) ─────────────────────────────────────────

  private triggerBlend() {
    // Shift to a random nearby hue
    const hsl = { h: 0, s: 0, l: 0 };
    this.bodyColor.getHSL(hsl);
    this.blendTarget.setHSL((hsl.h + 0.15 + Math.random() * 0.2) % 1, 0.8, 0.5);
    this.isBlending = true;
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  get position()         { return this.mesh.position; }
  get currentState()     { return this.state; }
  isTagging()            { return this.state === "tag"; }
  isHunterInTagRange(pos: THREE.Vector3) {
    return this.role === "hunter" && this.mesh.position.distanceTo(pos) <= this.cfg.tagRange;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
  }
}
