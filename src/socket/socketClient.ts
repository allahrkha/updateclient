import { io, Socket } from "socket.io-client";

// ─── Server URL ───────────────────────────────────────────────────────────────
// Set VITE_SERVER_URL in your Railway environment variables
const SERVER_URL = import.meta.env.VITE_SERVER_URL as string ?? "http://localhost:3001";

// ─── Singleton socket instance ────────────────────────────────────────────────
let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SERVER_URL, {
      autoConnect: false,
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      timeout: 10000,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

export function connectSocket(): Socket {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
