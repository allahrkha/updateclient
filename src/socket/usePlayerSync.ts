import { useEffect, useRef, useCallback } from "react";
import { getSocket } from "./socketClient";

// ─── Sync types ───────────────────────────────────────────────────────────────

export interface PlayerTransform {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  animationState: string;
}

export interface ColorSync {
  r: number;
  g: number;
  b: number;
}

export interface RemotePlayerUpdate {
  playerId: string;
  transform: PlayerTransform;
  color?: ColorSync;
}

interface UsePlayerSyncOptions {
  /** Called whenever a remote player's position changes */
  onRemoteMove?: (update: RemotePlayerUpdate) => void;
  /** Called when a remote player's color changes */
  onRemoteColor?: (playerId: string, color: ColorSync) => void;
  /** Hz rate to send position updates (default 20) */
  syncRate?: number;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function usePlayerSync({
  onRemoteMove,
  onRemoteColor,
  syncRate = 20,
}: UsePlayerSyncOptions = {}) {
  const socket   = getSocket();
  const lastSend = useRef(0);
  const lastTransform = useRef<PlayerTransform | null>(null);

  // ── Receive remote moves ─────────────────────────────────────────────────
  useEffect(() => {
    const onPlayerMoved = (data: RemotePlayerUpdate) => {
      onRemoteMove?.(data);
    };

    const onColorChanged = (data: { playerId: string; color: ColorSync }) => {
      onRemoteColor?.(data.playerId, data.color);
    };

    socket.on("player_moved",        onPlayerMoved);
    socket.on("player_color_changed", onColorChanged);

    return () => {
      socket.off("player_moved",        onPlayerMoved);
      socket.off("player_color_changed", onColorChanged);
    };
  }, [socket, onRemoteMove, onRemoteColor]);

  // ── Emit local transform ─────────────────────────────────────────────────
  const emitTransform = useCallback((transform: PlayerTransform) => {
    const now = performance.now();
    const interval = 1000 / syncRate;
    if (now - lastSend.current < interval) return;

    // Delta check — skip if barely moved
    const last = lastTransform.current;
    if (last) {
      const dx = Math.abs(transform.x - last.x);
      const dz = Math.abs(transform.z - last.z);
      const dr = Math.abs(transform.rotationY - last.rotationY);
      if (dx < 0.01 && dz < 0.01 && dr < 0.01 &&
          transform.animationState === last.animationState) return;
    }

    lastTransform.current = transform;
    lastSend.current = now;
    socket.emit("player_move", { transform });
  }, [socket, syncRate]);

  // ── Emit color change ────────────────────────────────────────────────────
  const emitColor = useCallback((color: ColorSync) => {
    socket.emit("player_color_change", { color });
  }, [socket]);

  return { emitTransform, emitColor };
}
