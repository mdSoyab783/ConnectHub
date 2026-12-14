import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaCheck,
  FaHeart,
  FaLink,
  FaPlay,
  FaRegHeart,
  FaTrashAlt,
  FaVolumeMute,
  FaVolumeUp,
} from "react-icons/fa";
import { Avatar } from "@/shared/ui";
import { getImageUrl } from "@/shared/lib";

export default function ReelPlayer({
  reel,
  currentUserId,
  busy,
  onLike,
  onDelete,
}) {
  const video = useRef(null);
  const [muted, setMuted] = useState(true);
  const [shareMessage, setShareMessage] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [mediaError, setMediaError] = useState(false);
  const liked = reel.likes.includes(currentUserId);
  useEffect(() => {
    const element = video.current;
    if (!element || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) element.pause();
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const share = async () => {
    const url = new URL(getImageUrl(reel.video), window.location.origin);
    setShareUrl(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Copy the link below");
    }
  };
  return (
    <article
      id={`reel-${reel._id}`}
      className="reel-entry"
      aria-label={`Reel by ${reel.user?.username || "a former member"}`}
    >
      <div className="reel-visual">
        <div className="reel-stage">
          <video
            ref={video}
            controls
            playsInline
            muted={muted}
            loop
            preload="metadata"
            src={getImageUrl(reel.video)}
            aria-label={reel.caption || "Community reel"}
            onVolumeChange={() => setMuted(video.current?.muted ?? true)}
            onError={() => setMediaError(true)}
            onPlay={() =>
              document
                .querySelectorAll(".reel-stage video")
                .forEach((element) => {
                  if (element !== video.current) element.pause();
                })
            }
          />
          <div className="reel-creator">
            <Avatar
              src={reel.user?.profileImage}
              alt={reel.user?.username || "Former member"}
              size={38}
            />
            <div>
              {reel.user ? (
                <Link to={`/users/${reel.user._id}`}>
                  @{reel.user.username}
                </Link>
              ) : (
                <strong>Former member</strong>
              )}
              <span>
                {new Date(reel.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
            <span className="reel-format">
              <FaPlay aria-hidden="true" /> Reel
            </span>
          </div>
          {mediaError && (
            <div className="reel-media-error" role="alert">
              <FaPlay aria-hidden="true" />
              <p>This video couldn’t be loaded.</p>
              <button
                onClick={() => {
                  setMediaError(false);
                  video.current?.load();
                }}
              >
                Try again
              </button>
            </div>
          )}
        </div>
        <div className="reel-action-rail">
          <button
            className={`reel-round-action ${liked ? "is-liked" : ""}`}
            aria-label={liked ? "Unlike reel" : "Like reel"}
            aria-pressed={liked}
            disabled={busy}
            onClick={() => onLike(reel)}
          >
            {liked ? <FaHeart /> : <FaRegHeart />}
            <span>{reel.likes.length}</span>
          </button>
          <button
            className="reel-round-action"
            aria-label={muted ? "Unmute reel" : "Mute reel"}
            onClick={() => {
              if (video.current) {
                video.current.muted = !video.current.muted;
                setMuted(video.current.muted);
              }
            }}
          >
            {muted ? <FaVolumeMute /> : <FaVolumeUp />}
            <span>Sound</span>
          </button>
          <button
            className="reel-round-action"
            aria-label="Copy video link"
            onClick={share}
          >
            {shareMessage === "Link copied" ? <FaCheck /> : <FaLink />}
            <span>Share</span>
          </button>
          {reel.user?._id === currentUserId && (
            <button
              className="reel-round-action reel-delete"
              aria-label="Delete your reel"
              disabled={busy}
              onClick={() => onDelete(reel._id)}
            >
              <FaTrashAlt />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
      <div className="reel-details">
        {reel.caption && <p>{reel.caption}</p>}
        {shareMessage && (
          <div className="reel-share-feedback" role="status">
            {shareMessage}
            {shareMessage !== "Link copied" && (
              <input
                aria-label="Video link"
                readOnly
                value={shareUrl}
                onFocus={(event) => event.target.select()}
              />
            )}
          </div>
        )}
      </div>
    </article>
  );
}
