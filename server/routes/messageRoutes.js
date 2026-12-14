const express = require("express");

const router =
  express.Router();

const {
  protect,
} = require("../middleware/authMiddleware");

const upload =
  require("../middleware/uploadMiddleware");
const { requireConversationAccess, requireMessageAccess } = require("../middleware/conversationAccess");

const {
  sendMessage,
  getMessages,
  markMessagesSeen,
  getUnreadCounts,
  deleteMessage,
  editMessage,
  reactToMessage,
  forwardMessage,
} = require("../controllers/messageController");


/* =====================================================
   SEND MESSAGE
===================================================== */

router.post(
  "/",
  protect,
  upload.single("image"),
  requireConversationAccess,
  sendMessage
);


/* =====================================================
   UNREAD COUNTS
===================================================== */

router.get(
  "/unread/counts",
  protect,
  getUnreadCounts
);


/* =====================================================
   MARK SEEN
===================================================== */

router.put(
  "/seen/:conversationId",
  protect,
  requireConversationAccess,
  markMessagesSeen
);


/* =====================================================
   EDIT MESSAGE
===================================================== */

router.put(
  "/edit/:messageId",
  protect,
  requireMessageAccess,
  editMessage
);


/* =====================================================
   REACT TO MESSAGE
===================================================== */

router.post(
  "/react/:messageId",
  protect,
  requireMessageAccess,
  reactToMessage
);
/* =====================================================
   FORWARD MESSAGE
===================================================== */
router.post(
  "/forward/:messageId",
  protect,
  requireMessageAccess,
  forwardMessage
);

/* =====================================================
   DELETE MESSAGE
===================================================== */

router.delete(
  "/:messageId",
  protect,
  requireMessageAccess,
  deleteMessage
);


/* =====================================================
   GET MESSAGES
===================================================== */

router.get(
  "/:conversationId",
  protect,
  requireConversationAccess,
  getMessages
);


module.exports = router;
