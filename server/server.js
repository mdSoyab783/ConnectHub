const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("./models/User");
const Conversation = require("./models/Conversation");

// Load configuration before importing modules that read environment variables.
dotenv.config();

// Routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");
const commentRoutes = require("./routes/commentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const conversationRoutes = require("./routes/conversationRoutes");
const messageRoutes = require("./routes/messageRoutes");

// Middleware
const errorHandler = require("./middleware/errorMiddleware");

// Database
const connectDB = require("./config/db");

// ==============================
// Ensure Upload Directories Exist
// ==============================

const uploadDirectories = [
  path.join(__dirname, "uploads"),
  path.join(__dirname, "uploads", "profile"),
  path.join(__dirname, "uploads", "cover"),
  path.join(__dirname, "uploads", "posts"),
];

uploadDirectories.forEach((directory) => {
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, {
      recursive: true,
    });

    console.log("📁 Created upload directory:", directory);
  }
});

const app = express();

// ==============================
// CORS
// ==============================

const allowedOrigins = [
  "http://localhost:5173",
  "https://connect-hub-one-sigma.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

// ==============================
// Middleware
// ==============================

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  }),
);

app.use(morgan("dev"));

// ==============================
// Routes
// ==============================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "🚀 Welcome to ConnectHub API",
    version: "1.0.0",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Server is running successfully!",
  });
});

app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);

app.use("/api/posts", postRoutes);

app.use("/api/comments", commentRoutes);

app.use("/api/notifications", notificationRoutes);

app.use("/api/conversations", conversationRoutes);

app.use("/api/messages", messageRoutes);

app.use("/api/ai", require("./routes/aiRoutes"));
app.use("/api", require("./routes/communityRoutes"));

// ==============================
// Static Uploads
// ==============================

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

console.log("Uploads Path:", path.join(__dirname, "uploads"));

// ==============================
// Error Handler
// ==============================

app.use(errorHandler);

// ==============================
// HTTP SERVER
// ==============================

const server = http.createServer(app);

// ==============================
// SOCKET.IO
// ==============================

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

// ==============================
// Store Online Users
// ==============================

const onlineUsers = new Map();
const userSockets = new Map();

io.use(async (socket, next) => {
  try {
    const decoded = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const user = await User.findById(decoded.id).select("fullName username profileImage").lean();
    if (!user) return next(new Error("Authentication required"));
    socket.userId = String(user._id);
    socket.user = user;
    next();
  } catch { next(new Error("Authentication required")); }
});

io.on("connection", (socket) => {
  console.log("🟢 User Connected:", socket.id);
  if (!userSockets.has(socket.userId)) userSockets.set(socket.userId, new Set());
  userSockets.get(socket.userId).add(socket.id);
  onlineUsers.set(socket.userId, socket.id);
  io.emit("onlineUsers", [...onlineUsers.keys()]);

  // ==========================
  // USER ONLINE
  // ==========================

  socket.on("join", (userId) => {
    if (userId === socket.userId) socket.emit("onlineUsers", [...onlineUsers.keys()]);
  });

  // ==========================
  // JOIN CONVERSATION
  // ==========================

  socket.on("joinConversation", async (conversationId, acknowledge) => {
    const reply = (success) => { if (typeof acknowledge === "function") acknowledge({ success }); };
    try {
      if (!mongoose.isObjectIdOrHexString(conversationId) || !await Conversation.exists({ _id: conversationId, participants: socket.userId })) return reply(false);
      await socket.join(conversationId);
      reply(true);
    } catch { reply(false); }
  });

  // ==========================
  // LEAVE CONVERSATION
  // ==========================

  socket.on("leaveConversation", (conversationId) => {
    if (!conversationId) return;

    socket.leave(conversationId);

    console.log(`🚪 ${socket.id} left conversation ${conversationId}`);
  });

  // ==========================
  // SEND MESSAGE
  // ==========================

  // Messages are emitted by the HTTP controller only after persistence and access checks.

  // ==========================
  // TYPING
  // ==========================

  socket.on("typing", (payload) => {
    const conversationId = payload?.conversationId;
    if (!socket.rooms.has(conversationId)) {
      return;
    }

    socket.to(conversationId).emit("userTyping", socket.user);
  });

  // ==========================
  // STOP TYPING
  // ==========================

  socket.on("stopTyping", (payload) => {
    const conversationId = payload?.conversationId;
    if (!socket.rooms.has(conversationId)) {
      return;
    }

    socket.to(conversationId).emit("userStoppedTyping");
  });

  // ==========================
  // DISCONNECT
  // ==========================

  socket.on("disconnect", () => {
    if (socket.userId) {
      const remaining = userSockets.get(socket.userId);
      remaining?.delete(socket.id);
      if (remaining?.size) onlineUsers.set(socket.userId, remaining.values().next().value);
      else { onlineUsers.delete(socket.userId); userSockets.delete(socket.userId); }

      console.log("🔴 User Disconnected:", socket.userId);

      io.emit("onlineUsers", [...onlineUsers.keys()]);
    }

    console.log("❌ Socket Closed:", socket.id);
  });
});

// ==============================
// Make available inside controllers
// ==============================

app.set("io", io);

app.set("onlineUsers", onlineUsers);

// ==============================
// START SERVER
// ==============================

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
});

