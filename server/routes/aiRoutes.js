const express = require("express");
const mongoose = require("mongoose");
const { protect } = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const { fail, text } = require("../utils/featureValidation");
const { askAI } = require("../utils/openaiAssistant");
const router = express.Router();
const quotaSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 },
  expires: Date,
});
quotaSchema.index({ expires: 1 }, { expireAfterSeconds: 0 });
const AIQuota = mongoose.model("AIQuota", quotaSchema);
router.use(protect);
router.get("/status", (req, res) =>
  res.json({
    success: true,
    configured: Boolean(process.env.OPENAI_API_KEY),
    dailyLimit: 30,
  }),
);
router.post(
  "/chat",
  asyncHandler(async (req, res) => {
    const message = text(req.body.message, "Message", 4000, true);
    const history = req.body.history ?? [];
    if (!Array.isArray(history) || history.length > 12)
      fail("History must contain at most 12 messages");
    const input = history.map((item) => {
      if (!item || !["user", "assistant"].includes(item.role))
        fail("Invalid history message");
      return {
        role: item.role,
        content: text(item.content, "History message", 4000, true),
      };
    });
    input.push({ role: "user", content: message });
    if (!process.env.OPENAI_API_KEY)
      fail(
        "ConnectHub AI is not available yet. Please ask the app owner to enable it.",
        503,
      );
    const now = new Date();
    try {
      const quota = await AIQuota.findOneAndUpdate(
        {
          _id: `${req.user._id}:${now.toISOString().slice(0, 10)}`,
          count: { $lt: 30 },
        },
        {
          $inc: { count: 1 },
          $setOnInsert: { expires: new Date(now.getTime() + 2 * 86400000) },
        },
        { upsert: true, new: true },
      );
      if (!quota)
        fail("Daily AI limit reached. Try again tomorrow (UTC).", 429);
    } catch (error) {
      if (error.code === 11000)
        fail("Daily AI limit reached. Try again tomorrow (UTC).", 429);
      throw error;
    }
    res.json({ success: true, reply: await askAI(input) });
  }),
);
module.exports = router;
