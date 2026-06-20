import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useGame } from "../context/GameContext";
import MobileControls from "../hud/MobileControls";
import CamouflageUI from "../hud/CamouflageUI";
import HunterDetectionUI from "../hud/HunterDetectionUI";
import Button from "../components/Button";
import { GameEngine, PRACTICE_PRESETS } from "../game/GameEngine";
import { usePlayerSync } from "../socket/usePlayerSync";
import { useSocket } from "../socket/useSocket";
import { getSocket, connectSocket } from "../socket/socketClient";
import { audioSystem } from "../game/AudioSystem";

function formatTime(s: number) {
  const m   = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = (s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

// ─── Score popup ───────────────────────────────────────────────────────────────
interface ScorePopup { id: number; text: string; color: string; }

export default function GameHUD() {
  const { gameState, setGameState, setScreen, setMatchResult, setWinner } = useGame();
  const [role, setRole]                   = useState<"chameleon" | "hunter">("chameleon");
  const [showSettings, setShowSettings]   = useState(false);
  const [accuracy, setAccuracy]           = useState(0);
  const [accuracyTier, setAccuracyTier]   = useState<string>("poor");
  const [phase, setPhase]                 = useState<string>("waiting");
  const [announcement, setAnnouncement]   = useState<string | null>(null);
  const [isAiming, setIsAiming]           = useState(false);
  const [targetDetected, setTargetDetected] = useState(false);
  const [showMissPenalty, setShowMissPenalty] = useState(false);
  const [scorePopups, setScorePopups]     = useState<ScorePopup[]>([]);
  const [killFeed, setKillFeed]           = useState<string[]>([]);
  const popupIdRef                        = useRef(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const { status } = useSocket();

  // ── Helper: show announcer banner ─────────────────────────────────────────
  const showAnnouncement = (msg: string, dur = 3500) => {
    setAnnouncement(msg);
    setTimeout(() => setAnnouncement(null), dur);
  };

  // ── Helper: add score popup ───────────────────────────────────────────────
  const addScorePopup = (text: string, color: string) => {
    const id = popupIdRef.current++;
    setScorePopups((prev) => [...prev, { id, text, color }]);
    setTimeout(() => setScorePopups((prev) => prev.filter((p) => p.id !== id)), 1800);
  };

  // ── Helper: add kill feed entry ───────────────────────────────────────────
  const addKillFeed = (msg: string) => {
    setKillFeed((prev) => [msg, ...prev].slice(0, 4));
    setTimeout(() => setKillFeed((prev) => prev.slice(0, -1)), 4000);
  };

  // ── Player sync ───────────────────────────────────────────────────────────
  const { emitTransform, emitColor } = usePlayerSync({
    onRemoteMove:  (update) => engineRef.current?.handleRemoteMove(update),
    onRemoteColor: (id, color) => engineRef.current?.handleRemoteColor(id, color),
  });

  // ── Server game events ────────────────────────────────────────────────────
  useEffect(() => {
    const socket = getSocket();

    // Role assigned by server
    const onRoleAssigned = ({ role: r }: { role: "chameleon" | "hunter" }) => {
      setRole(r);
      showAnnouncement(
        r === "hunter" ? "🔍 You are a HUNTER!" : "🦎 You are a CHAMELEON!",
        4000,
      );
    };

    // Server-authoritative game state (overrides client timer)
    const onGameState = (data: {
      phase: string; timeLeft: number;
      chameleonsAlive: number; huntersAlive: number;
    }) => {
      setPhase(data.phase);
      setGameState((g) => ({
        ...g,
        timeLeft:        data.timeLeft,
        chameléonsAlive: data.chameleonsAlive,
        huntersAlive:    data.huntersAlive,
      }));
    };

    // Phase change banner
    const onPhaseChange = ({ phase: p, timeLeft: t }: { phase: string; timeLeft: number }) => {
      setPhase(p);
      setGameState((g) => ({ ...g, timeLeft: t }));
      if (p === "hunt") {
        audioSystem.playSFX("roundStart");
        audioSystem.playGameMusic();
      }
    };

    // Announcer message
    const onAnnounce = ({ message }: { message: string }) => {
      showAnnouncement(message);
    };

    // Countdown beep
    const onCountdownBeep = () => audioSystem.playSFX("countdown");

    // Tag result (this hunter)
    const onTagResult = ({ success, reason, score }: {
      success: boolean; reason?: string; score?: number;
    }) => {
      if (success) {
        audioSystem.playSFX("eliminate");
        addScorePopup(`+${300} pts 🎯`, "#43E97B");
      } else {
        audioSystem.playSFX("miss");
        setShowMissPenalty(true);
        setTimeout(() => setShowMissPenalty(false), 1800);
        if (reason === "too-far")     addScorePopup("Too far! ❌", "#FF4757");
        if (reason === "cooldown")    addScorePopup("Cooldown! ⏳", "#FFD93D");
        if (reason === "phase-locked") addScorePopup("Not yet! 🔒", "#FF9500");
      }
    };

    // Someone was eliminated (broadcast to all)
    const onPlayerEliminated = ({
      chameleonId, hunterId, chameleonsRemaining,
    }: {
      chameleonId: string; hunterId: string; chameleonsRemaining: number;
    }) => {
      audioSystem.playSFX("eliminate");
      engineRef.current?.removeRemotePlayer(chameleonId);
      setGameState((g) => ({ ...g, chameléonsAlive: chameleonsRemaining }));
      addKillFeed(`🔍 caught a 🦎! (${chameleonsRemaining} left)`);
    };

    // This player was eliminated
    const onYouEliminated = ({ by }: { by: string }) => {
      audioSystem.playSFX("defeat");
      showAnnouncement(`😵 You were found by ${by}!`, 2500);
      setTimeout(() => setScreen("elimination"), 2500);
    };

    // Server round end (authoritative)
    const onRoundEnd = (data: {
      winner: "chameleons" | "hunters";
      mvp: string;
      scores: Array<{ playerId: string; score: number; xp: number; survivalTime: number; eliminations: number }>;
      duration: number;
    }) => {
      audioSystem.stopMusic();
      audioSystem.playSFX(data.winner === "chameleons" ? "victory" : "defeat");
      audioSystem.announce(`${data.winner === "chameleons" ? "Chameleons" : "Hunters"} win!`);

      const myScore = data.scores.find((s) => s.playerId === getSocket().id);

      setWinner(data.winner);
      setMatchResult({
        winner:      data.winner,
        xpEarned:    myScore?.xp ?? 0,
        coinsEarned: Math.floor((myScore?.score ?? 0) / 10),
        kills:       myScore?.eliminations ?? 0,
        survivalTime: myScore?.survivalTime ?? 0,
        mvp:         data.mvp,
      });
      setTimeout(() => setScreen("match-result"), 2000);
    };

    // Server corrects position (anti-cheat)
    const onPositionCorrected = (transform: { x: number; y: number; z: number }) => {
      const engine = engineRef.current;
      if (engine?.character?.mesh) {
        engine.character.mesh.position.set(transform.x, transform.y, transform.z);
      }
    };

    // Remote player left → remove from scene
    const onPlayerLeft = ({ playerId }: { playerId: string }) => {
      engineRef.current?.removeRemotePlayer(playerId);
      engineRef.current?.releasePlayerSpawn(playerId);
    };

    // Remote player joined → spawn in scene
    const onPlayerJoined = ({ player }: { player: { id: string; role: string } }) => {
      const r = player.role === "hunter" ? "hunter" : "chameleon";
      engineRef.current?.spawnRemotePlayer(player.id, r);
      engineRef.current?.addRoundPlayer(player.id, r);
      audioSystem.playSFX("playerJoin");
    };

    socket.on("role_assigned",       onRoleAssigned);
    socket.on("game_state",          onGameState);
    socket.on("phase_change",        onPhaseChange);
    socket.on("announce",            onAnnounce);
    socket.on("countdown_beep",      onCountdownBeep);
    socket.on("tag_result",          onTagResult);
    socket.on("player_eliminated",   onPlayerEliminated);
    socket.on("you_were_eliminated", onYouEliminated);
    socket.on("round_end",           onRoundEnd);
    socket.on("position_corrected",  onPositionCorrected);
    socket.on("player_left",         onPlayerLeft);
    socket.on("player_joined",       onPlayerJoined);

    return () => {
      socket.off("role_assigned",       onRoleAssigned);
      socket.off("game_state",          onGameState);
      socket.off("phase_change",        onPhaseChange);
      socket.off("announce",            onAnnounce);
      socket.off("countdown_beep",      onCountdownBeep);
      socket.off("tag_result",          onTagResult);
      socket.off("player_eliminated",   onPlayerEliminated);
      socket.off("you_were_eliminated", onYouEliminated);
      socket.off("round_end",           onRoundEnd);
      socket.off("position_corrected",  onPositionCorrected);
      socket.off("player_left",         onPlayerLeft);
      socket.off("player_joined",       onPlayerJoined);
    };
  }, []);

  // ── Mount Three.js engine ─────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine();
    engineRef.current = engine;

    engine.mount(canvas, {
      onCamouflageAccuracy: (pct, tier) => { setAccuracy(pct); setAccuracyTier(tier); },
      onAnimState: (_s) => {},
      onPhaseChange: (p, t) => {
        setPhase(p);
        setGameState((g) => ({ ...g, timeLeft: t }));
      },
      onTick:   (_p, t) => setGameState((g) => ({ ...g, timeLeft: t })),
      onRoundEnd: (w) => {
        setWinner(w);
        setScreen("match-result");
      },
      onAnnounce:        (msg) => showAnnouncement(msg),
      onPlayerEliminated: (_id, r) => setGameState((g) => ({ ...g, chameléonsAlive: r })),
      onAimChange:       (aim, det) => { setIsAiming(aim); setTargetDetected(det); },
      onMissPenalty:     () => {
        setShowMissPenalty(true);
        setTimeout(() => setShowMissPenalty(false), 1800);
      },
    });

    engine.setOnTransformEmit(emitTransform);

    // Color sync poll (blend events)
    const colorInterval = setInterval(() => {
      const sync = engine.consumeColorSync();
      if (sync) emitColor(sync);
    }, 100);

    // ── Practice mode vs Multiplayer ──────────────────────────────────────
    const isPractice   = sessionStorage.getItem("practiceMode") === "true";
    const diffKey      = (sessionStorage.getItem("practiceDifficulty") ?? "medium") as keyof typeof PRACTICE_PRESETS;
    const practiceConf = PRACTICE_PRESETS[diffKey] ?? PRACTICE_PRESETS.medium;

    if (isPractice) {
      setRole("chameleon"); // player is always chameleon in practice
      engine.startPracticeMode(practiceConf, {
        onPlayerTagged: () => {
          setScreen("elimination");
        },
        onAllEliminated: () => {
          setWinner("hunters");
          setMatchResult({ winner: "hunters", xpEarned: 0,
            coinsEarned: 0, kills: 0, survivalTime: 0, mvp: "Bot" });
          setTimeout(() => setScreen("match-result"), 1500);
        },
      });
    } else {
      // Multiplayer: register existing room players
      const socket = connectSocket();
      socket.emit("get_room_state");
      const onRoomState = (data: { players: Array<{ id: string; role: string }> }) => {
        data.players.forEach((p) => {
          if (p.id === socket.id) return;
          const r = p.role === "hunter" ? "hunter" : "chameleon";
          engine.spawnRemotePlayer(p.id, r);
          engine.addRoundPlayer(p.id, r);
        });
        socket.off("room_state", onRoomState);
      };
      socket.on("room_state", onRoomState);
      engine.startRound();
    }

    return () => {
      clearInterval(colorInterval);
      engine.dispose();
      engineRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isLow = gameState.timeLeft <= 30;

  return (
    <div className="h-full w-full relative overflow-hidden bg-black">

      {/* ── Three.js canvas ── */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ display: "block" }} />

      {/* ── TOP HUD ── */}
      <div className="absolute top-0 left-0 right-0 flex items-start justify-between px-4 pt-4 z-20 pointer-events-none">

        {/* Team counts */}
        <motion.div
          initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          className="bg-dark/70 backdrop-blur rounded-2xl px-3 py-2 pointer-events-auto"
        >
          <div className="flex items-center gap-2 text-accent text-sm font-body font-bold">
            <span>🦎</span><span>×{gameState.chameléonsAlive}</span>
          </div>
          <div className="flex items-center gap-2 text-secondary text-sm font-body font-bold mt-1">
            <span>🔍</span><span>×{gameState.huntersAlive}</span>
          </div>
        </motion.div>

        {/* Timer */}
        <motion.div
          initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="bg-dark/70 backdrop-blur rounded-2xl px-5 py-2 flex flex-col items-center"
        >
          <motion.p
            key={gameState.timeLeft}
            animate={isLow ? { scale: [1, 1.2, 1], color: ["#fff", "#FF4757", "#fff"] } : {}}
            transition={{ duration: 0.5 }}
            className={`font-game text-2xl ${isLow ? "text-danger" : "text-white"}`}
          >
            {formatTime(gameState.timeLeft)}
          </motion.p>
          <p className="text-white/40 text-xs font-body capitalize">{phase} phase</p>
        </motion.div>

        {/* Score + connection */}
        <motion.div
          initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          className="bg-dark/70 backdrop-blur rounded-2xl px-3 py-2 text-right"
        >
          <p className="text-warning font-game text-base">{gameState.score} pts</p>
          <p className="text-accent text-xs font-body">+{gameState.xpEarned} XP</p>
          <div className="flex items-center justify-end gap-1 mt-1">
            <span className={`w-1.5 h-1.5 rounded-full ${
              status === "connected"  ? "bg-accent animate-pulse" :
              status === "connecting" ? "bg-warning animate-pulse" : "bg-danger"
            }`} />
            <span className="text-white/30 text-[9px] font-body">
              {status === "connected" ? "ONLINE" : status === "connecting" ? "SYNC..." : "OFFLINE"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* ── PHASE BANNER ── */}
      <AnimatePresence>
        {phase === "hide" && (
          <motion.div
            initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 z-30
                       bg-accent/90 rounded-2xl px-6 py-2 font-game text-dark text-lg
                       border border-accent shadow-[0_0_20px_#43e97b]"
          >
            🏃 HIDE PHASE — Find your spot!
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ANNOUNCER BANNER ── */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            key={announcement}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="absolute top-1/3 left-1/2 -translate-x-1/2 z-40
                       bg-dark/90 border border-warning/60 rounded-3xl px-8 py-4
                       font-game text-warning text-xl text-center pointer-events-none
                       shadow-[0_0_40px_#FFD93D44]"
          >
            {announcement}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── KILL FEED ── */}
      <div className="absolute top-24 left-4 z-20 flex flex-col gap-1 pointer-events-none">
        <AnimatePresence>
          {killFeed.map((msg, i) => (
            <motion.div
              key={`${msg}-${i}`}
              initial={{ x: -60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -60, opacity: 0 }}
              className="bg-dark/80 rounded-xl px-3 py-1 text-xs font-body text-white/80 backdrop-blur"
            >
              {msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* ── SCORE POPUPS ── */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
        <AnimatePresence>
          {scorePopups.map((popup) => (
            <motion.div
              key={popup.id}
              initial={{ y: 0, opacity: 1, scale: 1 }}
              animate={{ y: -80, opacity: 0, scale: 1.3 }}
              transition={{ duration: 1.4, ease: "easeOut" }}
              className="absolute font-game text-2xl whitespace-nowrap"
              style={{ color: popup.color, textShadow: `0 0 20px ${popup.color}` }}
            >
              {popup.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* ── ROLE-SPECIFIC UI ── */}
      {role === "chameleon" && <CamouflageUI accuracy={accuracy} tier={accuracyTier} />}
      {role === "hunter" && (
        <HunterDetectionUI
          isAiming={isAiming}
          targetDetected={targetDetected}
          showMissPenalty={showMissPenalty}
          onTag={() => {
            const engine = engineRef.current;
            if (!engine) return;
            const pos = engine.character?.mesh.position;
            if (!pos) return;
            getSocket().emit("tag_attempt", {
              chameleonId:        engine.getDetectionState().highlightedId ?? "",
              hunterTransform:    { x: pos.x, y: pos.y, z: pos.z, rotationY: 0, animationState: "idle" },
              chameleonTransform: { x: 0,     y: 0,     z: 0,     rotationY: 0, animationState: "idle" },
            });
            // Also run client-side detection
            engine.attemptTag();
          }}
        />
      )}

      {/* ── MOBILE CONTROLS ── */}
      <MobileControls
        role={role}
        onBlend={() => engineRef.current?.activateCamouflage()}
        onJump={() => engineRef.current?.triggerJump()}
        onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
      />

      {/* ── SETTINGS OVERLAY ── */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-dark/90 z-50 flex items-center justify-center"
          >
            <div className="bg-card rounded-3xl p-6 w-80 flex flex-col gap-4">
              <h3 className="font-game text-white text-xl text-center">Paused</h3>
              <Button variant="primary" fullWidth onClick={() => setShowSettings(false)}>Resume</Button>
              <Button variant="ghost" fullWidth onClick={() => {
                audioSystem.stopMusic();
                setScreen("main-menu");
              }}>Leave Match</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause button */}
      <motion.button
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        onClick={() => setShowSettings(true)}
        className="absolute top-4 right-16 z-30 w-10 h-10 bg-dark/60 backdrop-blur rounded-xl
                   flex items-center justify-center text-white/70 hover:text-white text-lg"
      >
        ⏸
      </motion.button>
    </div>
  );
}
