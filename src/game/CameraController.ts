import * as THREE from "three";
import { InputState } from "./InputController";

const MIN_PITCH  = -0.35;
const MAX_PITCH  =  0.65;
const BASE_DIST  = 7;
const MIN_DIST   = 2.5;

export class CameraController {
  private yaw   = 0;
  private pitch = 0.22;
  private dist  = BASE_DIST;

  // Smoothed camera position
  private smoothPos = new THREE.Vector3();
  private initialized = false;

  private raycaster = new THREE.Raycaster();
  private colTargets: THREE.Object3D[] = [];

  constructor(
    private camera: THREE.PerspectiveCamera,
    private scene: THREE.Scene,
  ) {}

  /** Call with scene objects that should block the camera */
  setCollisionTargets(objects: THREE.Object3D[]) {
    this.colTargets = objects;
  }

  update(target: THREE.Vector3, input: InputState) {
    // Rotate yaw/pitch from input delta
    this.yaw   -= input.cameraDelta.x;
    this.pitch -= input.cameraDelta.y;
    this.pitch  = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch));

    // Desired camera offset from target
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    ).multiplyScalar(this.dist);

    const desired = target.clone().add(offset).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);

    // Collision: cast from target toward desired
    const dir = desired.clone().sub(target).normalize();
    this.raycaster.set(target, dir);
    const hits = this.raycaster.intersectObjects(this.colTargets, true);
    let useDist = this.dist;
    if (hits.length > 0 && hits[0].distance < this.dist) {
      useDist = Math.max(MIN_DIST, hits[0].distance - 0.3);
    }
    const safePos = target.clone()
      .add(dir.multiplyScalar(useDist))
      .addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);

    // Smooth follow
    if (!this.initialized) {
      this.smoothPos.copy(safePos);
      this.initialized = true;
    }
    this.smoothPos.lerp(safePos, 0.12);

    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(target.clone().add(new THREE.Vector3(0, 0.8, 0)));
  }

  /** Forward direction on XZ plane (for movement relative to camera) */
  getForwardDir(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  getRightDir(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }
}
