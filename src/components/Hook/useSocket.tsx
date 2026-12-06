
import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

import {
  AUTH_EVENT,
  TOKEN_NAME,
  tokenVarified,
  getToken,
} from "../utils/LocalStore";
import { API_ORIGIN } from "../../lib/api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_ORIGIN;

export const useSocket = () => {
  const socketRef = useRef<Socket | null>(null);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!SOCKET_URL) return;

    let isMounted = true;

    const connectSocket = () => {
      const token = getToken(TOKEN_NAME);
      const decoded = tokenVarified(TOKEN_NAME);
      if (!token || !decoded) {
        socketRef.current?.disconnect();
        socketRef.current = null;
        setConnected(false);
        setSocket(null);
        return;
      }

      // Disconnect previous socket
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      setConnected(false);
      setSocket(null);

      // Connect socket
      const socketInstance: Socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],

        // Backend will receive this through handshake.auth
        auth: { token },

        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10000,
        autoConnect: true,
      });

      socketRef.current = socketInstance;

      setSocket(socketInstance);

      // Connected
      socketInstance.on("connect", () => {
        console.log("⚡ Socket connected:", socketInstance.id);

        if (isMounted) {
          setConnected(true);
        }
      });

      // Disconnected
      socketInstance.on("disconnect", (reason) => {
        console.log("🔌 Socket disconnected:", reason);

        if (isMounted) {
          setConnected(false);
        }
      });

      // Connection error
      socketInstance.on("connect_error", (error) => {
        console.error("❌ Socket connection error:", error.message);

        if (isMounted) {
          setConnected(false);
        }
      });

      // Server authentication response
      socketInstance.on("connected", (data) => {
        if (data?.type === "authenticated") {
          console.log("✅ Authenticated user connected:", data.userId);
        } else {
          console.log("👤 Guest connected");
        }
      });

      // User online
      socketInstance.on("user-online", (data) => {
        console.log("🟢 User online:", data?.userId);
      });

      // User offline
      socketInstance.on("user-offline", (data) => {
        console.log("🔴 User offline:", data?.userId);
      });

      // General error
      socketInstance.on("error", (error) => {
        console.error("❌ Socket error:", error?.message);
      });
    };

    // Initial connection
    connectSocket();

    // Auth change listener
    const handleAuthChange = () => {
      console.log("🔄 Auth changed. Reconnecting socket...");
      connectSocket();
    };

    window.addEventListener(AUTH_EVENT, handleAuthChange);

    // Cleanup
    return () => {
      isMounted = false;

      window.removeEventListener(AUTH_EVENT, handleAuthChange);

      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      setConnected(false);
      setSocket(null);
    };
  }, []);

  return {
    socket,
    connected,
    configured: Boolean(SOCKET_URL),
  };
};
