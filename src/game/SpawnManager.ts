import * as THREE from "three";
import type { PlayerRole } from "../types";

// ─── Spawn point definition ───────────────────────────────────────────────────

export interface SpawnPoint {
  position: THREE.Vector3;
  rotation: number; // Y rotation in radians (facing direction)
  team: "chameleon" | "hunter" | "any";
  id: string;
}

// ─── Candy World spawn map ────────────────────────────────────────────────────
// Chameleons spawn scattered across the map (good hiding spots near objects)
// Hunters spawn at center, facing outward

const CANDY_WORLD_SPAWNS: Omit<SpawnPoint, "id">[] = [
  // ── Chameleon spawns (near hiding objects) ───────────────────────────────
  { position: new THREE.Vector3( 8,  0,  8),   rotation: Math.PI * 0.75, team: "chameleon" },
  { position: new THREE.Vector3(-8,  0,  8),   rotation: Math.PI * 0.25, team: "chameleon" },
  { position: new THREE.Vector3( 8,  0, -8),   rotation: Math.PI * 1.25, team: "chameleon" },
  { position: new THREE.Vector3(-8,  0, -8),   rotation: Math.PI * 1.75, team: "chameleon" },
  { position: new THREE.Vector3(15,  0,  4),   rotation: Math.PI,        team: "chameleon" },
  { position: new THREE.Vector3(-15, 0,  4),   rotation: 0,              team: "chameleon" },
  { position: new THREE.Vector3( 4,  0, 15),   rotation: Math.PI * 1.5,  team: "chameleon" },
  { position: new THREE.Vector3(-4,  0, -15),  rotation: Math.PI * 0.5,  team: "chameleon" },
  { position: new THREE.Vector3(20,  0, 10),   rotation: Math.PI * 0.9,  team: "chameleon" },
  { position: new THREE.Vector3(-20, 0, -10),  rotation: Math.PI * 0.1,  team: "chameleon" },
  { position: new THREE.Vector3(10,  0, -20),  rotation: Math.PI * 0.4,  team: "chameleon" },
  { position: new THREE.Vector3(-10, 0,  20),  rotation: Math.PI * 1.4,  team: "chameleon" },

  // ── Hunter spawns (center area, facing outward) ─────────────────────────
  { position: new THREE.Vector3( 2,  0,  0),   rotation: 0,              team: "hunter" },
  { position: new THREE.Vector3(-2,  0,  0),   rotation: Math.PI,        team: "hunter" },
  { position: new THREE.Vector3( 0,  0,  2),   rotation: Math.PI * 1.5,  team: "hunter" },
  { position: new THREE.Vector3( 0,  0, -2),   rotation: Math.PI * 0.5,  team: "hunter" },
];

// ─── SpawnManager ─────────────────────────────────────────────────────────────

export class SpawnManager {
  private spawnPoints: SpawnPoint[];
  private usedPoints  = new Set<string>();
  private playerSpawns = new Map<string, SpawnPoint>(); // playerId → spawn used

  constructor(mapName: "candy" | "forest" | "toy" | "space" = "candy") {
    const raw = mapName === "candy" ? CANDY_WORLD_SPAWNS : CANDY_WORLD_SPAWNS;
    this.spawnPoints = raw.map((s, i) => ({ ...s, id: `spawn-${i}` }));
  }

  // ── Get spawn for a player ────────────────────────────────────────────────

  getSpawnFor(playerId: string, role: PlayerRole): SpawnPoint {
    // Return previously assigned spawn if exists
    if (this.playerSpawns.has(playerId)) {
      return this.playerSpawns.get(playerId)!;
    }

    const team = role === "hunter" ? "hunter" : "chameleon";

    // Filter by team + not yet used
    const available = this.spawnPoints.filter(
      (s) => (s.team === team || s.team === "any") && !this.usedPoints.has(s.id),
    );

    // Fallback: if all used, pick random from team
    const pool = available.length > 0
      ? available
      : this.spawnPoints.filter((s) => s.team === team || s.team === "any");

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.usedPoints.add(chosen.id);
    this.playerSpawns.set(playerId, chosen);
    return chosen;
  }

  // ── Apply spawn to a Three.js object ─────────────────────────────────────

  applySpawn(object: THREE.Object3D, spawn: SpawnPoint) {
    object.position.copy(spawn.position);
    object.rotation.y = spawn.rotation;
  }

  // ── Respawn a player (new random point) ──────────────────────────────────

  respawn(playerId: string, role: PlayerRole): SpawnPoint {
    // Free old spawn
    const old = this.playerSpawns.get(playerId);
    if (old) this.usedPoints.delete(old.id);
    this.playerSpawns.delete(playerId);

    return this.getSpawnFor(playerId, role);
  }

  // ── Release a player's spawn (on leave/elimination) ──────────────────────

  releasePlayer(playerId: string) {
    const spawn = this.playerSpawns.get(playerId);
    if (spawn) this.usedPoints.delete(spawn.id);
    this.playerSpawns.delete(playerId);
  }

  // ── Reset all spawns ──────────────────────────────────────────────────────

  reset() {
    this.usedPoints.clear();
    this.playerSpawns.clear();
  }

  // ── Debug: get all spawn markers for visualization ────────────────────────

  getDebugMarkers(scene: THREE.Scene): THREE.Mesh[] {
    return this.spawnPoints.map((s) => {
      const geo  = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12);
      const mat  = new THREE.MeshBasicMaterial({
        color: s.team === "hunter" ? 0xff4757 : 0x43e97b,
        transparent: true,
        opacity: 0.7,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(s.position).setY(0.03);
      scene.add(mesh);
      return mesh;
    });
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getPlayerSpawn(playerId: string): SpawnPoint | undefined {
    return this.playerSpawns.get(playerId);
  }

  getAvailableCount(team: "chameleon" | "hunter"): number {
    return this.spawnPoints.filter(
      (s) => (s.team === team || s.team === "any") && !this.usedPoints.has(s.id),
    ).length;
  }

  /** Returns best hiding spots (chameleon-only) sorted by distance from center */
  getHidingSpots(): SpawnPoint[] {
    return this.spawnPoints
      .filter((s) => s.team === "chameleon")
      .sort((a, b) => b.position.length() - a.position.length()); // farthest first
  }
}
