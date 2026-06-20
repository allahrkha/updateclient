import { motion } from "framer-motion";
import { useState } from "react";
import { useGame } from "../context/GameContext";
import { useRoom } from "../socket/useRoom";
import { connectSocket } from "../socket/socketClient";
import Button from "../components/Button";
import Card from "../components/Card";

const sampleRooms = [
  { name: "Epic Hunters Room", players: 6, maxPlayers: 12, ping: 24, map: "🌲 Forest" },
  { name: "Candy Chaos", players: 3, maxPlayers: 8, ping: 48, map: "🍬 Candy World" },
  { name: "Space Seekers", players: 10, maxPlayers: 12, ping: 71, map: "🚀 Space Station" },
];

export default function JoinRoom() {
  const { setScreen } = useGame();
  const { joinRoom } = useRoom();
  const [code, setCode] = useState("");

  const handleJoin = (roomCode?: string) => {
    const target = roomCode ?? code;
    if (!target.trim()) return;
    connectSocket();
    joinRoom(target.trim()); // server responds with room_joined → useRoom navigates
  };

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 overflow-y-auto">
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button onClick={() => setScreen("play")} className="text-white/60 hover:text-white text-2xl">←</button>
        <h2 className="font-game text-white text-2xl">Join Room</h2>
      </motion.div>

      {/* Code input */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card border border-white/10 rounded-3xl p-4 mb-4"
      >
        <p className="text-white/60 text-sm font-body mb-2">Have a room code?</p>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Enter Code (e.g. XKQR91)"
            maxLength={8}
            className="flex-1 bg-dark border border-white/10 rounded-2xl px-4 py-3 text-white font-game
                       tracking-widest text-center focus:outline-none focus:border-primary transition-colors"
          />
          <Button variant="primary" size="md" onClick={() => handleJoin()}>Join</Button>
        </div>
      </motion.div>

      {/* Open rooms */}
      <p className="text-white/40 text-sm font-body mb-3">Open Rooms</p>
      <div className="flex flex-col gap-3 pb-8">
        {sampleRooms.map((room, i) => (
          <motion.div
            key={room.name}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + i * 0.1 }}
          >
            <Card className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-white font-game text-base">{room.name}</p>
                <div className="flex gap-3 text-white/40 text-xs font-body mt-1">
                  <span>👥 {room.players}/{room.maxPlayers}</span>
                  <span>{room.map}</span>
                  <span className={`${room.ping < 50 ? "text-accent" : room.ping < 100 ? "text-warning" : "text-danger"}`}>
                    📶 {room.ping}ms
                  </span>
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={() => handleJoin(room.name)}>Join</Button>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
