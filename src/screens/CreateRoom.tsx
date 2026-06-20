import { motion } from "framer-motion";
import { useState } from "react";
import { useGame } from "../context/GameContext";
import { useRoom } from "../socket/useRoom";
import { connectSocket } from "../socket/socketClient";
import Button from "../components/Button";

const maps = ["🌲 Forest World", "🍬 Candy World", "🧸 Toy Room", "🚀 Space Station"];

export default function CreateRoom() {
  const { setScreen, localPlayer } = useGame();
  const { createRoom } = useRoom();
  const [roomName, setRoomName] = useState(`${localPlayer.username}'s Room`);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [selectedMap, setSelectedMap] = useState(0);
  const [isPrivate, setIsPrivate] = useState(true);

  const handleCreate = () => {
    connectSocket();
    createRoom(); // server will emit room_created → useRoom sets room + navigates
  };

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-dark to-[#1a1a3e] px-4 overflow-y-auto">
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 pt-6 pb-4"
      >
        <button onClick={() => setScreen("play")} className="text-white/60 hover:text-white text-2xl">←</button>
        <h2 className="font-game text-white text-2xl">Create Room</h2>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="flex flex-col gap-5 pb-8"
      >
        {/* Room Name */}
        <div>
          <label className="text-white/60 text-sm font-body mb-2 block">Room Name</label>
          <input
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            className="w-full bg-card border border-white/10 rounded-2xl px-4 py-3 text-white font-body
                       focus:outline-none focus:border-primary transition-colors"
            maxLength={30}
          />
        </div>

        {/* Max Players */}
        <div>
          <label className="text-white/60 text-sm font-body mb-2 block">Max Players: <span className="text-white font-bold">{maxPlayers}</span></label>
          <input
            type="range" min={2} max={12} value={maxPlayers}
            onChange={(e) => setMaxPlayers(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-white/30 text-xs mt-1 font-body">
            <span>2</span><span>12</span>
          </div>
        </div>

        {/* Map Selection */}
        <div>
          <label className="text-white/60 text-sm font-body mb-2 block">Map</label>
          <div className="grid grid-cols-2 gap-3">
            {maps.map((map, i) => (
              <button
                key={map}
                onClick={() => setSelectedMap(i)}
                className={`p-3 rounded-2xl border-2 font-body text-sm transition-all
                  ${selectedMap === i
                    ? "border-primary bg-primary/20 text-white"
                    : "border-white/10 bg-card text-white/60 hover:border-white/30"}`}
              >
                {map}
              </button>
            ))}
          </div>
        </div>

        {/* Private Toggle */}
        <div className="flex items-center justify-between bg-card border border-white/10 rounded-2xl px-4 py-3">
          <div>
            <p className="text-white font-body font-semibold">Private Room</p>
            <p className="text-white/40 text-sm font-body">Invite only via room code</p>
          </div>
          <button
            onClick={() => setIsPrivate((v) => !v)}
            className={`w-14 h-7 rounded-full transition-colors relative ${isPrivate ? "bg-primary" : "bg-white/20"}`}
          >
            <span className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${isPrivate ? "left-8" : "left-1"}`} />
          </button>
        </div>

        <Button variant="accent" size="lg" fullWidth onClick={handleCreate}>
          🚀 Create Room
        </Button>
      </motion.div>
    </div>
  );
}
