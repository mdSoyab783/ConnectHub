const mongoose = require("mongoose");
const { Schema } = mongoose;
const userRef = { type: Schema.Types.ObjectId, ref: "User", required: true };
const options = { timestamps: true };

const savedSchema = new Schema(
  {
    user: userRef,
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  options,
);
savedSchema.index({ user: 1, post: 1 }, { unique: true });

const groupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    owner: userRef,
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  options,
);

const groupPostSchema = new Schema(
  {
    group: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    user: userRef,
    text: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  options,
);

const reelSchema = new Schema(
  {
    user: userRef,
    caption: { type: String, trim: true, maxlength: 1000, default: "" },
    video: { type: String, required: true },
    publicId: { type: String, default: "", select: false },
    likes: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  options,
);

const listingSchema = new Schema(
  {
    seller: userRef,
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    price: { type: Number, required: true, min: 0, max: 1000000000 },
    currency: { type: String, enum: ["NPR", "USD", "INR"], default: "NPR" },
    location: { type: String, trim: true, maxlength: 120, default: "" },
    image: { type: String, maxlength: 2000, default: "" },
    status: { type: String, enum: ["available", "sold"], default: "available" },
  },
  options,
);

module.exports = {
  SavedPost: mongoose.model("SavedPost", savedSchema),
  Group: mongoose.model("Group", groupSchema),
  GroupPost: mongoose.model("GroupPost", groupPostSchema),
  Reel: mongoose.model("Reel", reelSchema),
  Listing: mongoose.model("Listing", listingSchema),
};
