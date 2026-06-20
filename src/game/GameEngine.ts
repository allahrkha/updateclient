import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { InputController } from "./InputController";
import { CameraController } from "./CameraController";
import { Character } from "./Character";
import { CandyWorld } from "./CandyWorld";
import { RemotePlayersManager } from "../socket/RemotePlayers";
import type { PlayerTransform, ColorSync, RemotePlayerUpdate } from "../socket/usePlayerSync";
import { RoundManager } from "./RoundManager";
import type { RoundPhase, Winner } from "./RoundManager";
import { SpawnManager } from "./SpawnManager";
import { CamouflageSystem } from "./CamouflageSystem";
import { BotManager, PracticeConfig, PRACTICE_PRESETS } from "./BotManager";
import type { AccuracyTier } from "./CamouflageSystem";
import { DetectionSystem } from "./DetectionSystem";
import { audioSystem } from "./AudioSystem";

export { PRACTICE_PRESETS };
export type { PracticeConfig };

export interface GameCallbacks {
  onCamouflageAccuracy?: (pct: number, tier: AccuracyTier) => void;
  onAnimState?:          (state: string) => void;
  onPhaseChange?:        (phase: RoundPhase, timeLeft: number) => void;
  onTick?:               (phase: RoundPhase, timeLeft: number) => void;
  onRoundEnd?:           (winner: Winner) => void;
  onAnnounce?:           (message: string) => void;
  onPlayerEliminated?:   (playerId: string, remaining: number) => void;
  onAimChange?:          (isAiming: boolean, targetDetected: boolean) => void;
  onEliminate?:          (playerId: string) => void;
  onMissPenalty?:        (cooldownMs: number) => void;
}

export class GameEngine {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;

  private input!: InputController;
  private camCtrl!: CameraController;
  character!: Character; // public for position correction
  private world!: CandyWorld;
  private remotePlayers!: RemotePlayersManager;
  private roundManager!:  RoundManager;
  private spawnManager!:    SpawnManager;
  private camouflageSystem!:  CamouflageSystem;
  private detectionSystem!:   DetectionSystem;
  private botManager:         BotManager | null = null;
  private practiceMode        = false;

  private onTransformEmit?: (t: PlayerTransform) => void;
  private animId = 0;
  private lastTime = 0;
  private clock = new THREE.Clock();

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  callbacks: GameCallbacks = {};

  // ── Mount ─────────────────────────────────────────────────────────────────
  mount(canvas: HTMLCanvasElement, callbacks: GameCallbacks = {}) {
    this.callbacks = callbacks;
    const W = canvas.clientWidth  || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(W, H);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping       = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // Scene & Camera
    this.scene  = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xfce4ec, 0.012);
    this.camera = new THREE.PerspectiveCamera(65, W / H, 0.1, 200);

    // Post-processing (subtle bloom for candy glow)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom   = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.4, 0.85);
    this.composer.addPass(bloom);

    // Build world
    this.world         = new CandyWorld(this.scene);
    this.character     = new Character(this.scene, new THREE.Vector3(0, 0, 0));
    this.camCtrl       = new CameraController(this.camera, this.scene);
    this.camCtrl.setCollisionTargets(this.world.collidables);
    this.input         = new InputController(canvas);
    this.remotePlayers = new RemotePlayersManager(this.scene);
    this.spawnManager     = new SpawnManager("candy");
    this.detectionSystem = new DetectionSystem(
      this.camera,
      this.scene,
      {},
      {
        onTargetFound:  (_id, _score) => callbacks.onAimChange?.(true, true),
        onTargetLost:   ()            => callbacks.onAimChange?.(true, false),
        onEliminate:    (id)          => {
          audioSystem.playSFX("eliminate");
          this.roundManager.eliminateChameleon(id);
          this.remotePlayers.removePlayer(id);
          callbacks.onEliminate?.(id);
        },
        onMissPenalty:  (ms)          => {
          audioSystem.playSFX("miss");
          callbacks.onMissPenalty?.(ms);
        },
        onAimChange:    (aim, det)    => {
          if (det) audioSystem.playSFX("detection");
          callbacks.onAimChange?.(aim, det);
        },
      },
    );

    this.camouflageSystem = new CamouflageSystem(
      this.scene,
      this.world.collidables,
      {},
      {
        onAccuracy: (pct, tier) => callbacks.onCamouflageAccuracy?.(pct, tier),
      },
    );

    // Round Manager
    // Apply local player spawn
    const localSpawn = this.spawnManager.getSpawnFor("local", "chameleon");
    this.spawnManager.applySpawn(this.character.mesh, localSpawn);

    this.roundManager = new RoundManager(
      { hidePhaseDuration: 20, huntPhaseDuration: 180 },
      {
        onPhaseChange: (p, t) => {
          if (p === "hunt") {
            audioSystem.playSFX("roundStart");
            audioSystem.announce("Hunters released! The hunt begins!");
            audioSystem.playGameMusic();
            this.detectionSystem.setHunterLocked(false);
          }
          callbacks.onPhaseChange?.(p, t);
        },
        onTick:             (p, t) => {
          if (p === "hunt" && t === 60) audioSystem.announce("One minute remaining!");
          if (t <= 3 && t > 0)         audioSystem.playSFX("countdown");
          callbacks.onTick?.(p, t);
        },
        onRoundEnd: (w) => {
          audioSystem.stopMusic();
          audioSystem.playSFX(w === "hunters" ? "defeat" : "victory");
          audioSystem.announce(w === "hunters" ? "Hunters win!" : "Chameleons win!");
          callbacks.onRoundEnd?.(w);
        },
        onAnnounce:         (msg)  => callbacks.onAnnounce?.(msg),
        onPlayerEliminated: (id, r) => callbacks.onPlayerEliminated?.(id, r),
      },
    );

    window.addEventListener("resize", this.onResize);

    this.lastTime = performance.now();
    this.tick();
  }

  // ── Game loop ─────────────────────────────────────────────────────────────
  private tick = () => {
    this.animId = requestAnimationFrame(this.tick);

    const now   = performance.now();
    const delta = Math.min((now - this.lastTime) / 1000, 0.05); // cap at 50ms
    this.lastTime = now;

    const elapsedTime = this.clock.getElapsedTime();

    // Input
    const inputState = this.input.getState();

    // Update systems
    this.character.update(
      inputState,
      delta,
      this.camCtrl.getForwardDir(),
      this.camCtrl.getRightDir(),
    );
    this.camCtrl.update(this.character.position, inputState);
    this.world.update(elapsedTime);
    this.remotePlayers.update(delta);
    this.camouflageSystem.update(this.character);
    this.detectionSystem.update();

    // Update bots in practice mode
    if (this.botManager) {
      this.botManager.update(delta, this.character.position, this.roundManager.getPhase());
    }

    // Emit local position to server at 20Hz
    const pos = this.character.position;
    this.onTransformEmit?.({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      rotationY: this.character.mesh.rotation.y,
      animationState: this.character.currentAnimState,
    });

    // Sample ground color under character for camouflage
    this.sampleCamouflage();

    // Callback for anim state → HUD
    this.callbacks.onAnimState?.(this.character.currentAnimState);

    this.composer.render();
  };

  // ── Camouflage color sampling ─────────────────────────────────────────────
  private camouflageActive = false;
  private lastSampleTime   = 0;

  private sampleCamouflage() {
    // Sample every 200ms when camouflage is active
    if (!this.camouflageActive) return;
    const now = performance.now();
    if (now - this.lastSampleTime < 200) return;
    this.lastSampleTime = now;

    this.raycaster.set(
      this.character.position.clone().add(new THREE.Vector3(0, 5, 0)),
      new THREE.Vector3(0, -1, 0),
    );

    const hits = this.raycaster.intersectObjects(this.world.collidables, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    if (!hit.face || !hit.object) return;

    let surfaceColor = new THREE.Color(0xff69b4); // fallback: candy pink

    const mesh = hit.object as THREE.Mesh;
    const mat  = mesh.material as THREE.MeshStandardMaterial;
    if (mat?.color) surfaceColor = mat.color.clone();

    this.character.setBodyColor(surfaceColor);

    // Accuracy now handled by CamouflageSystem — remove legacy call
  }

  // ── Public API ───────────────────────────────────────────────────────────
  // ── Round Manager API ─────────────────────────────────────────────────
  startRound()  { this.roundManager.start(); }
  resetRound()  { this.roundManager.reset(); this.spawnManager.reset(); }
  getRoundState() { return this.roundManager.getState(); }
  eliminateChameleon(id: string) { return this.roundManager.eliminateChameleon(id); }
  addRoundPlayer(id: string, role: "chameleon" | "hunter") {
    this.roundManager.addPlayer(id, role);
  }

  spawnRemotePlayer(playerId: string, role: "chameleon" | "hunter") {
    const spawn = this.spawnManager.getSpawnFor(playerId, role);
    this.remotePlayers.upsertPlayer(playerId, {
      x: spawn.position.x,
      y: spawn.position.y,
      z: spawn.position.z,
      rotationY: spawn.rotation,
      animationState: "idle",
    });
  }

  releasePlayerSpawn(playerId: string) {
    this.spawnManager.releasePlayer(playerId);
    this.detectionSystem.unregisterChameleon(playerId);
  }

  // ── Detection API ─────────────────────────────────────────────────────────
  attemptTag() {
    return this.detectionSystem.attemptTag();
  }

  getDetectionState() {
    return this.detectionSystem.getState();
  }

  registerLocalAsChameleon() {
    this.detectionSystem.registerChameleon(
      "local",
      this.character.mesh,
      () => this.camouflageSystem.getAccuracy(),
    );
  }

  // ── Remote player API ───────────────────────────────────────────────────
  setOnTransformEmit(cb: (t: PlayerTransform) => void) {
    this.onTransformEmit = cb;
  }

  handleRemoteMove(update: RemotePlayerUpdate) {
    this.remotePlayers.upsertPlayer(update.playerId, update.transform);
  }

  handleRemoteColor(playerId: string, color: ColorSync) {
    this.remotePlayers.updateColor(playerId, color);
  }

  removeRemotePlayer(playerId: string) {
    this.remotePlayers.removePlayer(playerId);
  }

  activateCamouflage() {
    audioSystem.playSFX("blend");
    const result = this.camouflageSystem.activate(this.character.position);
    if (result) {
      // Emit color sync to server
      const sync = this.camouflageSystem.getColorSync();
      // (emitColor hook wired via GameHUD)
      this._pendingColorSync = sync;
    }
  }

  _pendingColorSync: { r: number; g: number; b: number } | null = null;

  consumeColorSync() {
    const s = this._pendingColorSync;
    this._pendingColorSync = null;
    return s;
  }

  applyRemoteColor(playerId: string, color: { r: number; g: number; b: number }) {
    this.remotePlayers.updateColor(playerId, color);
  }

  triggerJump() {
    audioSystem.playSFX("jump");
    this.input.triggerJump();
  }

  /** Set joystick direction from React mobile HUD (normalized -1..1) */
  setJoystick(x: number, y: number) {
    this.input.joystickDir.set(x, y);
  }

  // ── Resize ───────────────────────────────────────────────────────────────
  private onResize = () => {
    const W = window.innerWidth, H = window.innerHeight;
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
    this.composer.setSize(W, H);
  };

  // ── Dispose ──────────────────────────────────────────────────────────────
  // ── Practice mode API ──────────────────────────────────────────────────────────────
  startPracticeMode(
    config: PracticeConfig,
    callbacks: { onPlayerTagged?: () => void; onAllEliminated?: () => void } = {},
  ) {
    this.practiceMode = true;

    this.botManager = new BotManager(
      this.scene,
      config,
      {
        onBotEliminated: (id) => {
          this.roundManager.eliminateChameleon(id);
        },
        onPlayerTagged: () => callbacks.onPlayerTagged?.(),
        onAllEliminated: () => callbacks.onAllEliminated?.(),
      },
    );

    this.botManager.spawnBots();
    this.botManager.registerWithRoundManager((id, role) => this.roundManager.addPlayer(id, role));
    this.botManager.registerWithDetectionSystem((id, mesh, getAcc) =>
      this.detectionSystem.registerChameleon(id, mesh, getAcc),
    );

    this.roundManager.start();
    audioSystem.playGameMusic();
  }

  eliminateBotById(botId: string): boolean {
    return this.botManager?.eliminateBot(botId) ?? false;
  }

  getBotManager() { return this.botManager; }
  isPracticeMode() { return this.practiceMode; }

  dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener("resize", this.onResize);
    this.input.dispose();
    this.remotePlayers.dispose();
    this.botManager?.dispose();
    audioSystem.stopMusic();
    this.renderer.dispose();
    this.composer.dispose();
  }
}
