import { useEffect, useState, useCallback } from "react";
import { connectSocket, disconnectSocket, getSocket } from "./socketClient";
import type { Socket } from "socket.io-client";

export type SocketStatus = "disconnected" | "connecting" | "connected" | "error";

interface UseSocketReturn {
  socket: Socket;
  status: SocketStatus;
  connect: () => void;
  disconnect: () => void;
}

export function useSocket(): UseSocketReturn {
  const [status, setStatus] = useState<SocketStatus>("disconnected");

  useEffect(() => {
    const socket = connectSocket();
    setStatus("connecting");

    const onConnect    = () => setStatus("connected");
    const onDisconnect = () => setStatus("disconnected");
    const onError      = () => setStatus("error");
    const onReconnect  = () => setStatus("connecting");

    socket.on("connect",           onConnect);
    socket.on("disconnect",        onDisconnect);
    socket.on("connect_error",     onError);
    socket.on("reconnect_attempt", onReconnect);
    socket.on("reconnect",         onConnect);

    return () => {
      socket.off("connect",           onConnect);
      socket.off("disconnect",        onDisconnect);
      socket.off("connect_error",     onError);
      socket.off("reconnect_attempt", onReconnect);
      socket.off("reconnect",         onConnect);
    };
  }, []);

  const connect    = useCallback(() => connectSocket(),    []);
  const disconnect = useCallback(() => disconnectSocket(), []);

  return { socket: getSocket(), status, connect, disconnect };
}
