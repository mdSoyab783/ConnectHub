import {
  useEffect,
  useState,
} from "react";

import { io } from "socket.io-client";

import { useAuth } from "./useAuth.js";

import { SocketContext } from "./socketContext.js";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "http://localhost:3000";

const socket = io(SOCKET_URL, { autoConnect: false });

export const SocketProvider = ({ children }) => {
  const { user, token } = useAuth();

  const [onlineUsers, setOnlineUsers] =
    useState([]);
  const userId = user?.id || user?._id;

  useEffect(() => {
    if (!userId || !token) { setOnlineUsers([]); return; }
    socket.auth = { token };
    const join = () => socket.emit("join", userId);
    socket.on("connect", join);

    const handleOnlineUsers = (
      users
    ) => {
      setOnlineUsers(users);
    };

    socket.on(
      "onlineUsers",
      handleOnlineUsers
    );
    socket.connect();

    return () => {
      socket.off("connect", join);
      socket.disconnect();
      socket.off(
        "onlineUsers",
        handleOnlineUsers
      );
    };
  }, [userId, token]);

  // ==========================
  // Conversation Helpers
  // ==========================

  const joinConversation = (
    conversationId
  ) => {
    if (!conversationId) return;

    socket.emit(
      "joinConversation",
      conversationId
    );
  };

  const leaveConversation = (
    conversationId
  ) => {
    if (!conversationId) return;

    socket.emit(
      "leaveConversation",
      conversationId
    );
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineUsers,
        joinConversation,
        leaveConversation,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
