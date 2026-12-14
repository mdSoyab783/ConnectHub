const express = require("express");

const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const { protect, optionalProtect } = require("../middleware/authMiddleware");

const {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
  toggleLike,
  getPostsByUser,
} = require("../controllers/postController");

// =====================
// Public Routes
// =====================
router.get("/", optionalProtect, getAllPosts);

// IMPORTANT: Put this BEFORE "/:id"
router.get("/user/:userId", optionalProtect, getPostsByUser);

router.get("/:id", optionalProtect, getPostById);

// =====================
// Protected Routes
// =====================
router.post(
  "/",
  protect,
  upload.single("postImage"),
  createPost
);

router.put("/:id/like", protect, toggleLike);

router.put("/:id", protect, updatePost);

router.delete("/:id", protect, deletePost);

module.exports = router;
