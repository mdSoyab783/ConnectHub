const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const cloudinary = require("../config/cloudinary");
const { fail } = require("./featureValidation");
const directory = path.join(__dirname, "../uploads/reels");

const videoType = (buffer) => {
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString() === "ftyp")
    return "mp4";
  if (
    buffer.length >= 4 &&
    buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  )
    return "webm";
  fail("Upload an MP4 or WebM video");
};

const saveVideo = async (file) => {
  if (!file) fail("Choose a video to upload");
  const extension = videoType(file.buffer);
  const configured =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET;
  if (configured) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { resource_type: "video", folder: "connecthub/reels" },
        (error, result) =>
          error
            ? reject(error)
            : resolve({ video: result.secure_url, publicId: result.public_id }),
      );
      stream.end(file.buffer);
    });
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_REEL_STORAGE !== "true"
  ) {
    fail(
      "Video storage is not configured. Configure Cloudinary or a persistent uploads disk.",
      503,
    );
  }
  await fs.mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await fs.writeFile(path.join(directory, filename), file.buffer);
  return { video: `/uploads/reels/${filename}`, publicId: "" };
};

const deleteVideo = async (reel) => {
  if (reel.publicId) {
    await cloudinary.uploader.destroy(reel.publicId, {
      resource_type: "video",
    });
  } else if (/^\/uploads\/reels\/[\w-]+\.(mp4|webm)$/.test(reel.video)) {
    await fs.rm(path.join(directory, path.basename(reel.video)), {
      force: true,
    });
  }
};

module.exports = { saveVideo, deleteVideo, videoType };
