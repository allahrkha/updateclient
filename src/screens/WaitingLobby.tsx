import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { useGame } from "../context/GameContext";
import Button from "../components/Button";
import Avatar from "../components/Avatar";
import AllahrkhaLogo from "../components/AllahrkhaLogo";
import { useRoom } from "../socket/useRoom";
import { useSocket } from "../socket/useSocket";
import { getSocket } from "../socket/socketClient";
import { audioSystem } from "../game/AudioSystem";

const AVATARS = ["🦎", "🐸", "🦊", "🐺", "🦁", "🐯", "🦝", "🐼"];

export default function WaitingLobby() {
  const { room, localPlayer, setScreen, addNotification } = useGame();
  const { leaveRoom, requestRoomState } = useRoom();
  const { status } = useSocket();
  const [countdown, setCountdown] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  const isHost = room?.hostId === localPlayer.id;
  const code   = room?.code ?? "??????";

  // ── Unlock audio + sync room on mount ──────────────────────────────────────
  useEffect(() => {
    audioSystem.unlock();
    audioSystem.playMenuMusic();
    requestRoomState();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Server events ─────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = getSocket();

    // Another player joined → play sound
    const onJoined = ({ player }: { player: { username: string } }) => {
      audioSystem.playSFX("playerJoin");
      addNotification({ type: "player-joined", message: `${player.username} joined!` });
    };

    // Game started by host → countdown then navigate
    const onPhaseChange = ({ phase }: { phase: string }) => {
      if (phase === "hide") {
        audioSystem.stopMusic();
        setCountdown(3);
      }
    };

    // Announce messages
    const onAnnounce = ({ message }: { message: string }) => {
      addNotification({ type: "achievement", message });
    };

    socket.on("player_joined", onJoined);
    socket.on("phase_change",  onPhaseChange);
    socket.on("announce",      onAnnounce);

    return () => {
      socket.off("player_joined", onJoined);
      socket.off("phase_change",  onPhaseChange);
      socket.off("announce",      onAnnounce);
    };
  }, [addNotification]);

  // ── Countdown timer ───────────────────────────────────────────────────────
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) { setScreen("in-game"); return; }
    audioSystem.playSFX("countdown");
    const t = setTimeout(() => setCountdown((c) => (c ?? 1) - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, setScreen]);

  // ── Host: start game ──────────────────────────────────────────────────────
  const handleStart = () => {
    audioSystem.playSFX("uiClick");
    getSocket().emit("start_game");
    // Local countdown starts when server responds with phase_change → "hide"
  };

  // ── Players to display ────────────────────────────────────────────────────
  const displayPlayers = room?.players ?? [];

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 relative">

      {/* ALLAHRKHA logo */}
      <AllahrkhaLogo />

      {/* Header */}
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center justify-between pt-6 pb-3"
      >
        <div>
          <h2 className="font-game text-white text-2xl">Waiting Lobby</h2>
          <div className="flex items-center gap-2">
            <p className="text-white/40 text-sm font-body">{room?.name ?? "Room"} · {room?.map}</p>
            {/* Connection status */}
            <span className={`w-2 h-2 rounded-full ${
              status === "connected" ? "bg-accent animate-pulse" :
              status === "connecting" ? "bg-warning animate-pulse" : "bg-danger"
            }`} />
          </div>
        </div>

        {/* Room code */}
        <div className="bg-primary/20 border border-primary/40 rounded-2xl px-4 py-2 text-center">
          <p className="text-white/50 text-xs font-body">Room Code</p>
          <p className="font-game text-primary text-lg tracking-widest">{code}</p>
        </div>
      </motion.div>

      {/* Players grid */}
      <div className="grid grid-cols-2 gap-3 flex-1 overflow-y-auto pb-4">
        {displayPlayers.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.08 }}
            className={`bg-card border rounded-3xl p-4 flex flex-col items-center gap-2
              ${p.isReady ? "border-accent/60" : "border-white/10"}`}
          >
            <div className="relative">
              <Avatar
                emoji={AVATARS[i % AVATARS.length]}
                size="lg"
                color={
                  p.role === "hunter"    ? "#FF6584" :
                  p.role === "chameleon" ? "#43E97B" :
                  p.isHost              ? "#FFD93D" : "#6C63FF"
                }
              />
              {p.isHost && <span className="absolute -top-1 -right-1 text-lg">👑</span>}
              {p.role === "hunter"    && <span className="absolute -bottom-1 -right-1 text-base">🔍</span>}
              {p.role === "chameleon" && <span className="absolute -bottom-1 -right-1 text-base">🦎</span>}
            </div>

            <p className="font-game text-white text-sm text-center truncate w-full">{p.username}</p>
            <p className="text-white/40 text-xs font-body">Lv.{p.level}</p>

            {/* Role badge */}
            {p.role !== "unassigned" && (
              <span className={`text-xs font-body px-2 py-0.5 rounded-full ${
                p.role === "hunter"
                  ? "bg-secondary/20 text-secondary"
                  : "bg-accent/20 text-accent"
              }`}>
                {p.role === "hunter" ? "🔍 Hunter" : "🦎 Chameleon"}
              </span>
            )}

            {/* Ready badge */}
            <span className={`text-xs font-body px-3 py-1 rounded-full ${
              p.isReady ? "bg-accent/20 text-accent" : "bg-white/10 text-white/40"
            }`}>
              {p.id === localPlayer.id
                ? ready ? "✓ Ready" : "Not Ready"
                : p.isReady ? "✓ Ready" : "Waiting..."}
            </span>

            {/* Host kick button */}
            {isHost && p.id !== localPlayer.id && (
              <button
                onClick={() => addNotification({ type: "player-joined", message: `${p.username} was kicked` })}
                className="text-danger/60 hover:text-danger text-xs font-body mt-1"
              >
                Kick
              </button>
            )}
          </motion.div>
        ))}

        {/* Empty slots */}
        {Array.from({ length: Math.max(0, (room?.maxPlayers ?? 8) - displayPlayers.length) })
          .slice(0, 4)
          .map((_, i) => (
            <div
              key={`empty-${i}`}
              className="bg-card/30 border border-dashed border-white/10 rounded-3xl p-4
                         flex flex-col items-center justify-center gap-2"
            >
              <span className="text-4xl opacity-20">👤</span>
              <p className="text-white/20 text-xs font-body">Empty Slot</p>
            </div>
          ))}
      </div>

      {/* Countdown overlay */}
      <AnimatePresence>
        {countdown !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-dark/85 flex flex-col items-center justify-center z-50"
          >
            <motion.div
              key={countdown}
              initial={{ scale: 2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              className="text-9xl font-game text-warning drop-shadow-[0_0_30px_#FFD93D]"
            >
              {countdown === 0 ? "GO! 🦎" : countdown}
            </motion.div>
            <p className="text-white/50 font-body text-base mt-4">Get ready to hide!</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom actions */}
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex gap-3 py-4"
      >
        <Button variant="ghost" size="lg" onClick={() => {
          audioSystem.playSFX("uiClick");
          leaveRoom();
        }}>
          Leave
        </Button>

        <Button
          variant={ready ? "accent" : "primary"}
          size="lg"
          fullWidth
          onClick={() => {
            audioSystem.playSFX("uiClick");
            setReady((r) => !r);
          }}
        >
          {ready ? "✓ Ready!" : "Ready Up"}
        </Button>

        {isHost && (
          <Button variant="secondary" size="lg" onClick={handleStart}>
            Start! 🚀
          </Button>
        )}
      </motion.div>
    </div>
  );
}
