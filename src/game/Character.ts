import * as THREE from "three";
import { InputState } from "./InputController";

const WALK_SPEED  = 4.5;
const RUN_SPEED   = 9.0;
const JUMP_FORCE  = 7.0;
const GRAVITY     = -22.0;
const GROUND_Y    = 0.0;

export type AnimState = "idle" | "walk" | "run" | "jump" | "fall" | "land";

export class Character {
  mesh: THREE.Group;

  private body!: THREE.Mesh;
  private headMesh!: THREE.Mesh;
  private eyeL!: THREE.Mesh;
  private eyeR!: THREE.Mesh;
  private tailMesh!: THREE.Mesh;

  private velocity = new THREE.Vector3();
  private isGrounded = true;
  private animState: AnimState = "idle";
  private targetRotY = 0;
  private blendColor = new THREE.Color(0x43e97b);
  private _bodyMat!: THREE.MeshStandardMaterial;

  // Bob animation
  private bobTime = 0;

  constructor(scene: THREE.Scene, startPos = new THREE.Vector3(0, 0, 0)) {
    this.mesh = new THREE.Group();
    this.buildMesh();
    this.mesh.position.copy(startPos);
    scene.add(this.mesh);
  }

  private buildMesh() {
    // ── Body ─────────────────────────────────────────────────────────────────
    this._bodyMat = new THREE.MeshStandardMaterial({
      color: 0x43e97b,
      roughness: 0.35,
      metalness: 0.3,
      emissive: 0x1a6b3a,
      emissiveIntensity: 0.25,
    });

    const bodyGeo = new THREE.CapsuleGeometry(0.42, 0.9, 8, 16);
    this.body = new THREE.Mesh(bodyGeo, this._bodyMat);
    this.body.position.y = 0.9;
    this.body.castShadow = true;

    // ── Head ─────────────────────────────────────────────────────────────────
    const headMat = this._bodyMat.clone();
    const headGeo = new THREE.SphereGeometry(0.32, 12, 10);
    this.headMesh = new THREE.Mesh(headGeo, headMat);
    this.headMesh.position.set(0, 1.72, 0.12);
    this.headMesh.castShadow = true;

    // ── Eyes ─────────────────────────────────────────────────────────────────
    const eyeGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const pupilGeo = new THREE.SphereGeometry(0.05, 6, 6);

    this.eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeL.position.set(-0.16, 1.80, 0.28);
    this.eyeR.position.set( 0.16, 1.80, 0.28);

    const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
    const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
    pupilL.position.set(0, 0, 0.06);
    pupilR.position.set(0, 0, 0.06);
    this.eyeL.add(pupilL);
    this.eyeR.add(pupilR);

    // ── Tail ─────────────────────────────────────────────────────────────────
    const tailGeo = new THREE.ConeGeometry(0.10, 0.55, 8);
    this.tailMesh = new THREE.Mesh(tailGeo, headMat);
    this.tailMesh.position.set(0, 0.85, -0.52);
    this.tailMesh.rotation.x = Math.PI / 2.3;

    // ── Legs (simple cylinders) ───────────────────────────────────────────────
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2ecf66, roughness: 0.5 });
    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.5, 8);
    const positions = [[-0.28, 0.26, 0.2], [0.28, 0.26, 0.2], [-0.28, 0.26, -0.2], [0.28, 0.26, -0.2]];
    positions.forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x, y, z);
      this.mesh.add(leg);
    });

    this.mesh.add(this.body, this.headMesh, this.eyeL, this.eyeR, this.tailMesh);
    this.mesh.castShadow = true;
  }

  update(
    input: InputState,
    delta: number,
    cameraForward: THREE.Vector3,
    cameraRight: THREE.Vector3,
  ) {
    this.bobTime += delta;

    // ── Horizontal movement ───────────────────────────────────────────────────
    const speed = input.run ? RUN_SPEED : WALK_SPEED;
    const moveDir = new THREE.Vector3();

    if (input.move.length() > 0.05) {
      moveDir
        .addScaledVector(cameraForward, input.move.y)
        .addScaledVector(cameraRight,   input.move.x)
        .setY(0)
        .normalize();

      this.velocity.x = moveDir.x * speed;
      this.velocity.z = moveDir.z * speed;

      // Face movement direction
      this.targetRotY = Math.atan2(moveDir.x, moveDir.z);
      this.animState  = input.run ? "run" : "walk";
    } else {
      // Friction
      this.velocity.x *= 0.82;
      this.velocity.z *= 0.82;
      if (Math.abs(this.velocity.x) < 0.01) this.velocity.x = 0;
      if (Math.abs(this.velocity.z) < 0.01) this.velocity.z = 0;
      if (this.isGrounded) this.animState = "idle";
    }

    // ── Jump ─────────────────────────────────────────────────────────────────
    if (input.jump && this.isGrounded) {
      this.velocity.y = JUMP_FORCE;
      this.isGrounded = false;
      this.animState  = "jump";
    }

    // ── Gravity ───────────────────────────────────────────────────────────────
    if (!this.isGrounded) {
      this.velocity.y += GRAVITY * delta;
      this.animState = this.velocity.y < 0 ? "fall" : "jump";
    }

    // ── Apply velocity ────────────────────────────────────────────────────────
    this.mesh.position.addScaledVector(this.velocity, delta);

    // ── Ground clamp ─────────────────────────────────────────────────────────
    if (this.mesh.position.y <= GROUND_Y) {
      this.mesh.position.y = GROUND_Y;
      if (!this.isGrounded && this.velocity.y < -1) this.animState = "land";
      this.velocity.y  = 0;
      this.isGrounded  = true;
    }

    // ── World boundary ────────────────────────────────────────────────────────
    const BOUND = 38;
    this.mesh.position.x = Math.max(-BOUND, Math.min(BOUND, this.mesh.position.x));
    this.mesh.position.z = Math.max(-BOUND, Math.min(BOUND, this.mesh.position.z));

    // ── Smooth rotation ───────────────────────────────────────────────────────
    const diff = ((this.targetRotY - this.mesh.rotation.y) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    this.mesh.rotation.y += diff * 0.18;

    // ── Visual bobbing ────────────────────────────────────────────────────────
    const isMoving = Math.abs(this.velocity.x) + Math.abs(this.velocity.z) > 0.5;
    const freq = input.run ? 10 : 6;
    const amp  = isMoving ? 0.06 : 0.02;
    this.body.position.y = 0.9 + Math.sin(this.bobTime * freq) * amp;
    this.headMesh.position.y = 1.72 + Math.sin(this.bobTime * freq + 0.5) * amp;

    // ── Eye wiggle ────────────────────────────────────────────────────────────
    const eyeWiggle = Math.sin(this.bobTime * 2.5) * 0.03;
    this.eyeL.rotation.z =  eyeWiggle;
    this.eyeR.rotation.z = -eyeWiggle;

    // ── Tail wag ──────────────────────────────────────────────────────────────
    this.tailMesh.rotation.y = Math.sin(this.bobTime * 3) * 0.3;

    // ── Blend trigger ────────────────────────────────────────────────────────
    if (input.blend) {
      this.triggerBlend();
    }
  }

  private triggerBlend() {
    // Cycle through chameleon colors as a demonstration
    const hue = Math.random();
    this.blendColor.setHSL(hue, 0.85, 0.55);
    this._bodyMat.color.copy(this.blendColor);
    this._bodyMat.emissive.copy(this.blendColor).multiplyScalar(0.3);
    if ((this.headMesh.material as THREE.MeshStandardMaterial).color) {
      (this.headMesh.material as THREE.MeshStandardMaterial).color.copy(this.blendColor);
    }
  }

  /** Called by camouflage system with the sampled surface color */
  setBodyColor(color: THREE.Color) {
    this.blendColor.copy(color);
    this._bodyMat.color.copy(color);
    this._bodyMat.emissive.copy(color).multiplyScalar(0.25);
  }

  get position() { return this.mesh.position; }
  get currentAnimState() { return this.animState; }
}
