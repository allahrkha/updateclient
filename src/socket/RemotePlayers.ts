import * as THREE from "three";
import type { PlayerTransform, ColorSync } from "./usePlayerSync";

// ─── Remote player mesh ───────────────────────────────────────────────────────

interface RemotePlayer {
  group:   THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  target:  THREE.Vector3;   // smoothed movement target
  targetRotY: number;
}

export class RemotePlayersManager {
  private players = new Map<string, RemotePlayer>();
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  // ── Build a chameleon mesh (same style as local Character) ────────────────
  private buildMesh(color = 0x43e97b): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial } {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.4,
      metalness: 0.25,
      emissive: new THREE.Color(color).multiplyScalar(0.2),
      emissiveIntensity: 0.3,
    });

    // Body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 8, 16), bodyMat);
    body.position.y = 0.9;
    body.castShadow = true;

    // Head
    const headMat = bodyMat.clone();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), headMat);
    head.position.set(0, 1.72, 0.12);
    head.castShadow = true;

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.16, 1.80, 0.28);
    eyeR.position.set( 0.16, 1.80, 0.28);

    // Username label (simple colored dot above head)
    const dotGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xff6584 });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.y = 2.5;

    // Legs
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2ecf66, roughness: 0.5 });
    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.5, 8);
    [[-0.28, 0.26, 0.2], [0.28, 0.26, 0.2], [-0.28, 0.26, -0.2], [0.28, 0.26, -0.2]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x, y, z);
      group.add(leg);
    });

    group.add(body, head, eyeL, eyeR, dot);
    return { group, bodyMat };
  }

  // ── Add / update player ───────────────────────────────────────────────────
  upsertPlayer(id: string, transform: PlayerTransform, hexColor?: string) {
    if (!this.players.has(id)) {
      const color = hexColor ? parseInt(hexColor.replace("#", ""), 16) : 0x43e97b;
      const { group, bodyMat } = this.buildMesh(color);
      group.position.set(transform.x, transform.y, transform.z);
      this.scene.add(group);
      this.players.set(id, {
        group,
        bodyMat,
        target:     new THREE.Vector3(transform.x, transform.y, transform.z),
        targetRotY: transform.rotationY,
      });
    } else {
      const rp = this.players.get(id)!;
      rp.target.set(transform.x, transform.y, transform.z);
      rp.targetRotY = transform.rotationY;
    }
  }

  // ── Update color ──────────────────────────────────────────────────────────
  updateColor(id: string, color: ColorSync) {
    const rp = this.players.get(id);
    if (!rp) return;
    const c = new THREE.Color(color.r, color.g, color.b);
    rp.bodyMat.color.copy(c);
    rp.bodyMat.emissive.copy(c).multiplyScalar(0.2);
  }

  // ── Remove player ─────────────────────────────────────────────────────────
  removePlayer(id: string) {
    const rp = this.players.get(id);
    if (!rp) return;
    this.scene.remove(rp.group);
    this.players.delete(id);
  }

  // ── Per-frame smooth interpolation ────────────────────────────────────────
  update(delta: number) {
    const lerpFactor = Math.min(1, delta * 14); // smooth at ~14 steps/s
    this.players.forEach((rp) => {
      rp.group.position.lerp(rp.target, lerpFactor);
      const diffY = ((rp.targetRotY - rp.group.rotation.y) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      rp.group.rotation.y += diffY * lerpFactor;
    });
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────
  dispose() {
    this.players.forEach((_, id) => this.removePlayer(id));
  }

  get count() { return this.players.size; }
}
