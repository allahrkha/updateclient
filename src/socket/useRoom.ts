import { useEffect, useCallback, useRef } from "react";
import { getSocket } from "./socketClient";
import { useGame } from "../context/GameContext";
import type { Player, Room } from "../types";

// ─── Server payload types (matching chameleon-server/src/types.ts) ────────────
interface ServerPlayer {
  id: string;
  username: string;
  role: "chameleon" | "hunter" | "unassigned";
  color: string;
  isAlive: boolean;
  score: number;
}

interface RoomCreatedPayload  { roomCode: string; player: ServerPlayer; }
interface RoomJoinedPayload   { roomCode: string; player: ServerPlayer; existingPlayers: ServerPlayer[]; }
interface PlayerJoinedPayload { player: ServerPlayer; }
interface PlayerLeftPayload   { playerId: string; username: string; }
interface RoomStatePayload    { roomCode: string; players: ServerPlayer[]; status: string; }
interface ErrorPayload        { message: string; }

// ─── Adapter: Server player → local Player ────────────────────────────────────
function toLocalPlayer(sp: ServerPlayer, hostId: string, localId: string): Player {
  return {
    id:       sp.id,
    username: sp.username,
    role:     sp.role === "unassigned" ? "unassigned" : sp.role,
    color:    sp.color,
    isAlive:  sp.isAlive,
    score:    sp.score,
    isHost:   sp.id === hostId,
    isReady:  false,
    level:    1,
    avatar:   sp.id === localId ? "🦎" : "🐸",
  };
}

export function useRoom() {
  const { localPlayer, setRoom, setScreen, addNotification } = useGame();
  const socket = getSocket();

  // Track current room code for cleanup
  const roomCodeRef = useRef<string | null>(null);

  useEffect(() => {
    // ── room_created ──────────────────────────────────────────────────────────
    const onRoomCreated = ({ roomCode, player }: RoomCreatedPayload) => {
      roomCodeRef.current = roomCode;
      const newRoom: Room = {
        code:       roomCode,
        name:       `${localPlayer.username}'s Room`,
        hostId:     player.id,
        players:    [toLocalPlayer(player, player.id, player.id)],
        status:     "waiting",
        maxPlayers: 12,
        map:        "🍬 Candy World",
        isPrivate:  true,
      };
      setRoom(newRoom);
      setScreen("waiting-lobby");
    };

    // ── room_joined ───────────────────────────────────────────────────────────
    const onRoomJoined = ({ roomCode, player, existingPlayers }: RoomJoinedPayload) => {
      roomCodeRef.current = roomCode;
      const hostId = existingPlayers[0]?.id ?? player.id;
      const allPlayers = [
        ...existingPlayers.map((p) => toLocalPlayer(p, hostId, player.id)),
        toLocalPlayer(player, hostId, player.id),
      ];
      const newRoom: Room = {
        code:       roomCode,
        name:       "Candy Room",
        hostId,
        players:    allPlayers,
        status:     "waiting",
        maxPlayers: 12,
        map:        "🍬 Candy World",
        isPrivate:  false,
      };
      setRoom(newRoom);
      setScreen("waiting-lobby");
    };

    // ── player_joined ─────────────────────────────────────────────────────────
    const onPlayerJoined = ({ player }: PlayerJoinedPayload) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const already = prev.players.find((p) => p.id === player.id);
        if (already) return prev;
        const newP = toLocalPlayer(player, prev.hostId, socket.id ?? "");
        addNotification({ type: "player-joined", message: `${player.username} joined!` });
        return { ...prev, players: [...prev.players, newP] };
      });
    };

    // ── player_left ───────────────────────────────────────────────────────────
    const onPlayerLeft = ({ playerId, username }: PlayerLeftPayload) => {
      setRoom((prev) => {
        if (!prev) return prev;
        addNotification({ type: "player-joined", message: `${username} left` });
        const players = prev.players.filter((p) => p.id !== playerId);
        const hostId  = players[0]?.id ?? prev.hostId;
        return { ...prev, players, hostId };
      });
    };

    // ── room_state ────────────────────────────────────────────────────────────
    const onRoomState = ({ roomCode, players, status }: RoomStatePayload) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const hostId = players[0]?.id ?? prev.hostId;
        return {
          ...prev,
          code:    roomCode,
          players: players.map((p) => toLocalPlayer(p, hostId, socket.id ?? "")),
          status:  status as Room["status"],
        };
      });
    };

    // ── role_assigned ──────────────────────────────────────────────────────────
    const onRoleAssigned = ({ role }: { role: "chameleon" | "hunter" }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const players = prev.players.map((p) =>
          p.id === socket.id ? { ...p, role } : p
        );
        return { ...prev, players };
      });
    };

    // ── game_state ────────────────────────────────────────────────────────────
    const onGameState = (_data: unknown) => {
      // Handled in GameHUD via direct socket listener
    };

    // ── error ─────────────────────────────────────────────────────────────────
    const onError = ({ message }: ErrorPayload) => {
      addNotification({ type: "achievement", message: `❌ ${message}` });
    };

    socket.on("room_created",  onRoomCreated);
    socket.on("room_joined",   onRoomJoined);
    socket.on("player_joined", onPlayerJoined);
    socket.on("player_left",   onPlayerLeft);
    socket.on("room_state",    onRoomState);
    socket.on("role_assigned", onRoleAssigned);
    socket.on("game_state",    onGameState);
    socket.on("error",         onError);

    return () => {
      socket.off("room_created",  onRoomCreated);
      socket.off("room_joined",   onRoomJoined);
      socket.off("player_joined", onPlayerJoined);
      socket.off("player_left",   onPlayerLeft);
      socket.off("room_state",    onRoomState);
      socket.off("role_assigned", onRoleAssigned);
      socket.off("game_state",    onGameState);
      socket.off("error",         onError);
    };
  }, [socket, localPlayer, setRoom, setScreen, addNotification]);

  // ── Actions ──────────────────────────────────────────────────────────────────
  const createRoom = useCallback(() => {
    socket.emit("create_room", { username: localPlayer.username });
  }, [socket, localPlayer.username]);

  const joinRoom = useCallback((roomCode: string) => {
    socket.emit("join_room", { roomCode, username: localPlayer.username });
  }, [socket, localPlayer.username]);

  const leaveRoom = useCallback(() => {
    socket.emit("leave_room");
    roomCodeRef.current = null;
    setRoom(null);
    setScreen("main-menu");
  }, [socket, setRoom, setScreen]);

  const requestRoomState = useCallback(() => {
    socket.emit("get_room_state");
  }, [socket]);

  return { createRoom, joinRoom, leaveRoom, requestRoomState };
}
