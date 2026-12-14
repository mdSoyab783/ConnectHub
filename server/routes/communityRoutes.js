const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const User = require("../models/User");
const Post = require("../models/Post");
const {
  SavedPost,
  Group,
  GroupPost,
  Reel,
  Listing,
} = require("../models/Community");
const { protect } = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const {
  fail,
  text,
  escapeRegex,
  pagination,
  listingInput,
} = require("../utils/featureValidation");
const { saveVideo, deleteVideo } = require("../utils/reelStorage");
const router = express.Router();
const person = "fullName username profileImage";
router.use(protect);

router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    return res
      .status(400)
      .json({ success: false, message: "Invalid resource ID" });
  next();
});

const list = async (model, filter, req, populate, key) => {
  const { page, limit, skip } = pagination(req.query);
  let query = model
    .find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit);
  if (populate) query = query.populate(populate);
  const [items, total] = await Promise.all([
    query.lean(),
    model.countDocuments(filter),
  ]);
  return {
    success: true,
    [key]: items,
    page,
    hasMore: page * limit < total,
    total,
  };
};

router.get(
  "/friends",
  asyncHandler(async (req, res) => {
    const tab = req.query.tab || "following";
    if (!["following", "followers", "discover"].includes(tab))
      fail("Unknown friends filter");
    const q = escapeRegex(text(req.query.q, "Search", 100));
    const ids = tab === "followers" ? req.user.followers : req.user.following;
    const filter = {
      _id:
        tab === "discover"
          ? { $nin: [req.user._id, ...req.user.following] }
          : { $in: ids },
    };
    if (q)
      filter.$or = [
        { fullName: { $regex: q, $options: "i" } },
        { username: { $regex: q, $options: "i" } },
      ];
    const { page, limit, skip } = pagination(req.query);
    const [users, total] = await Promise.all([
      User.find(filter)
        .select(person + " bio")
        .sort({ username: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);
    const following = new Set(req.user.following.map(String));
    res.json({
      success: true,
      users: users.map((u) => ({
        ...u,
        isFollowing: following.has(String(u._id)),
      })),
      page,
      hasMore: page * limit < total,
      total,
    });
  }),
);

router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const id = req.user._id;
    const [activity, saved, groups, reels, listings] = await Promise.all([
      Post.aggregate([
        { $match: { user: id } },
        {
          $group: {
            _id: null,
            posts: { $sum: 1 },
            likes: { $sum: { $size: "$likes" } },
            comments: { $sum: "$commentsCount" },
          },
        },
      ]),
      SavedPost.aggregate([
        { $match: { user: id } },
        {
          $lookup: {
            from: "posts",
            localField: "post",
            foreignField: "_id",
            as: "post",
          },
        },
        { $unwind: "$post" },
        {
          $match: {
            $or: [
              { "post.visibility": { $ne: "private" } },
              { "post.user": id },
            ],
          },
        },
        { $count: "count" },
      ]),
      Group.countDocuments({ members: id }),
      Reel.countDocuments({ user: id }),
      Listing.countDocuments({ seller: id, status: "available" }),
    ]);
    res.json({
      success: true,
      stats: {
        posts: activity[0]?.posts || 0,
        likes: activity[0]?.likes || 0,
        comments: activity[0]?.comments || 0,
        followers: req.user.followers.length,
        following: req.user.following.length,
        saved: saved[0]?.count || 0,
        groups,
        reels,
        listings,
      },
    });
  }),
);

const visiblePost = async (id, user) => {
  const post = await Post.findOne({
    _id: id,
    $or: [{ visibility: { $ne: "private" } }, { user }],
  });
  if (!post) fail("Post not found", 404);
  return post;
};

router.get(
  "/saved",
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    // Join before pagination so deleted/private posts do not leave empty pages.
    const result = await SavedPost.aggregate([
      { $match: { user: req.user._id } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "posts",
          localField: "post",
          foreignField: "_id",
          as: "post",
        },
      },
      { $unwind: "$post" },
      {
        $match: {
          $or: [
            { "post.visibility": { $ne: "private" } },
            { "post.user": req.user._id },
          ],
        },
      },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            { $replaceRoot: { newRoot: "$post" } },
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);
    const posts = await Post.populate(result[0].items, {
      path: "user",
      select: person,
    });
    const total = result[0].total[0]?.count || 0;
    res.json({
      success: true,
      posts: posts.map((p) => ({ ...p, isSaved: true })),
      page,
      hasMore: page * limit < total,
      total,
    });
  }),
);
router.get(
  "/saved/:id",
  asyncHandler(async (req, res) => {
    await visiblePost(req.params.id, req.user._id);
    res.json({
      success: true,
      isSaved: Boolean(
        await SavedPost.exists({ user: req.user._id, post: req.params.id }),
      ),
    });
  }),
);
router.put(
  "/saved/:id",
  asyncHandler(async (req, res) => {
    await visiblePost(req.params.id, req.user._id);
    try {
      await SavedPost.updateOne(
        { user: req.user._id, post: req.params.id },
        { $setOnInsert: { user: req.user._id, post: req.params.id } },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    res.json({ success: true, isSaved: true });
  }),
);
router.delete(
  "/saved/:id",
  asyncHandler(async (req, res) => {
    await SavedPost.deleteOne({ user: req.user._id, post: req.params.id });
    res.json({ success: true, isSaved: false });
  }),
);

router.get(
  "/memories",
  asyncHandler(async (req, res) => {
    const now = new Date();
    const data = await list(
      Post,
      {
        user: req.user._id,
        createdAt: { $lt: new Date(Date.UTC(now.getUTCFullYear(), 0, 1)) },
        $expr: {
          $and: [
            { $eq: [{ $month: "$createdAt" }, now.getUTCMonth() + 1] },
            { $eq: [{ $dayOfMonth: "$createdAt" }, now.getUTCDate()] },
          ],
        },
      },
      req,
      { path: "user", select: person },
      "posts",
    );
    res.json({
      ...data,
      date: now.toISOString().slice(0, 10),
      timezone: "UTC",
    });
  }),
);

const groupView = (g, user) => ({
  _id: g._id,
  name: g.name,
  description: g.description,
  owner: g.owner,
  createdAt: g.createdAt,
  memberCount: g.members.length,
  isMember: g.members.some((id) => String(id) === String(user)),
  isOwner: String(g.owner) === String(user),
});
const memberGroup = async (id, user) => {
  const group = await Group.findById(id);
  if (!group) fail("Group not found", 404);
  if (!group.members.some((member) => String(member) === String(user)))
    fail("Join the group to read or publish posts", 403);
  return group;
};

router.get(
  "/groups",
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.mine === "true") filter.members = req.user._id;
    const q = text(req.query.q, "Search", 100);
    if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
    const data = await list(Group, filter, req, null, "groups");
    res.json({
      ...data,
      groups: data.groups.map((g) => groupView(g, req.user._id)),
    });
  }),
);
router.post(
  "/groups",
  asyncHandler(async (req, res) => {
    const group = await Group.create({
      name: text(req.body.name, "Name", 80, true),
      description: text(req.body.description, "Description", 1000),
      owner: req.user._id,
      members: [req.user._id],
    });
    res
      .status(201)
      .json({ success: true, group: groupView(group, req.user._id) });
  }),
);
router.get(
  "/groups/:id",
  asyncHandler(async (req, res) => {
    const group = await Group.findById(req.params.id);
    if (!group) fail("Group not found", 404);
    res.json({ success: true, group: groupView(group, req.user._id) });
  }),
);
router.put(
  "/groups/:id/membership",
  asyncHandler(async (req, res) => {
    const group = await Group.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { members: req.user._id } },
      { new: true },
    );
    if (!group) fail("Group not found", 404);
    res.json({ success: true, group: groupView(group, req.user._id) });
  }),
);
router.delete(
  "/groups/:id/membership",
  asyncHandler(async (req, res) => {
    const group = await Group.findById(req.params.id);
    if (!group) fail("Group not found", 404);
    if (String(group.owner) === String(req.user._id))
      fail("The owner cannot leave their group");
    const updated = await Group.findByIdAndUpdate(
      group._id,
      { $pull: { members: req.user._id } },
      { new: true },
    );
    res.json({ success: true, group: groupView(updated, req.user._id) });
  }),
);
router.delete(
  "/groups/:id",
  asyncHandler(async (req, res) => {
    const group = await Group.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!group) fail("Group not found or you are not its owner", 404);
    await GroupPost.deleteMany({ group: group._id });
    res.json({ success: true });
  }),
);
router.get(
  "/groups/:id/posts",
  asyncHandler(async (req, res) => {
    await memberGroup(req.params.id, req.user._id);
    res.json(
      await list(
        GroupPost,
        { group: req.params.id },
        req,
        { path: "user", select: person },
        "posts",
      ),
    );
  }),
);
router.post(
  "/groups/:id/posts",
  asyncHandler(async (req, res) => {
    await memberGroup(req.params.id, req.user._id);
    const post = await GroupPost.create({
      group: req.params.id,
      user: req.user._id,
      text: text(req.body.text, "Post", 3000, true),
    });
    await post.populate("user", person);
    res.status(201).json({ success: true, post });
  }),
);

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 2 },
  fileFilter: (req, file, cb) => {
    if (!["video/mp4", "video/webm"].includes(file.mimetype))
      return cb(
        Object.assign(new Error("Choose an MP4 or WebM video"), {
          statusCode: 400,
        }),
      );
    cb(null, true);
  },
});
router.get(
  "/reels",
  asyncHandler(async (req, res) => {
    res.json(
      await list(Reel, {}, req, { path: "user", select: person }, "reels"),
    );
  }),
);
router.post(
  "/reels",
  videoUpload.single("video"),
  asyncHandler(async (req, res) => {
    const caption = text(req.body.caption, "Caption", 1000);
    const stored = await saveVideo(req.file);
    let reel;
    try {
      reel = await Reel.create({ user: req.user._id, caption, ...stored });
    } catch (error) {
      await deleteVideo(stored);
      throw error;
    }
    await reel.populate("user", person);
    const data = reel.toObject();
    delete data.publicId;
    res.status(201).json({ success: true, reel: data });
  }),
);
router.put(
  "/reels/:id/like",
  asyncHandler(async (req, res) => {
    if (typeof req.body.liked !== "boolean")
      fail("liked must be true or false");
    const update = req.body.liked
      ? { $addToSet: { likes: req.user._id } }
      : { $pull: { likes: req.user._id } };
    const reel = await Reel.findByIdAndUpdate(req.params.id, update, {
      new: true,
    }).populate("user", person);
    if (!reel) fail("Reel not found", 404);
    res.json({ success: true, reel });
  }),
);
router.delete(
  "/reels/:id",
  asyncHandler(async (req, res) => {
    const reel = await Reel.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).select("+publicId");
    if (!reel) fail("Reel not found or you are not its owner", 404);
    // Keep the record available for retry if storage deletion fails.
    await deleteVideo(reel);
    await reel.deleteOne();
    res.json({ success: true });
  }),
);

router.get(
  "/marketplace",
  asyncHandler(async (req, res) => {
    const filter =
      req.query.mine === "true"
        ? { seller: req.user._id }
        : { status: "available" };
    const q = text(req.query.q, "Search", 100);
    if (q) filter.title = { $regex: escapeRegex(q), $options: "i" };
    res.json(
      await list(
        Listing,
        filter,
        req,
        { path: "seller", select: person },
        "listings",
      ),
    );
  }),
);
router.post(
  "/marketplace",
  asyncHandler(async (req, res) => {
    const listing = await Listing.create({
      ...listingInput(req.body),
      seller: req.user._id,
    });
    await listing.populate("seller", person);
    res.status(201).json({ success: true, listing });
  }),
);
router.patch(
  "/marketplace/:id",
  asyncHandler(async (req, res) => {
    if (!["available", "sold"].includes(req.body.status))
      fail("Choose available or sold");
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.id, seller: req.user._id },
      { $set: { status: req.body.status } },
      { new: true },
    ).populate("seller", person);
    if (!listing) fail("Listing not found or you are not its seller", 404);
    res.json({ success: true, listing });
  }),
);
router.delete(
  "/marketplace/:id",
  asyncHandler(async (req, res) => {
    const listing = await Listing.findOneAndDelete({
      _id: req.params.id,
      seller: req.user._id,
    });
    if (!listing) fail("Listing not found or you are not its seller", 404);
    res.json({ success: true });
  }),
);

module.exports = router;
