const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const asyncHandler = require("./asyncHandler");
const { fail } = require("../utils/featureValidation");

const requireConversationAccess = asyncHandler(async (req, res, next) => {
  const id = req.params.conversationId || req.body?.conversationId;
  if (!mongoose.isObjectIdOrHexString(id))
    fail("A valid conversation ID is required");
  if (!(await Conversation.exists({ _id: id, participants: req.user._id })))
    fail("Conversation not found or access denied", 403);
  next();
});
const requireMessageAccess = asyncHandler(async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.messageId))
    fail("A valid message ID is required");
  const message = await Message.findById(req.params.messageId).select(
    "conversation",
  );
  if (!message) fail("Message not found", 404);
  if (
    !(await Conversation.exists({
      _id: message.conversation,
      participants: req.user._id,
    }))
  )
    fail("Conversation access denied", 403);
  next();
});
module.exports = { requireConversationAccess, requireMessageAccess };
