import { useEffect, useRef, useState } from "react";
import { FaArrowUp, FaCloudUploadAlt, FaTimes } from "react-icons/fa";
import { ErrorMessage } from "@/shared/ui";
const MAX_SIZE = 25 * 1024 * 1024;

export default function ReelComposer({ busy, onClose, onPublish }) {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const select = (candidate) => {
    setError("");
    if (!candidate) return;
    if (
      !["video/mp4", "video/webm"].includes(candidate.type) ||
      candidate.size > MAX_SIZE
    ) {
      setFile(null);
      setError("Choose an MP4 or WebM video, up to 25 MB.");
      return;
    }
    setFile(candidate);
  };
  return (
    <section
      id="reel-composer"
      className="reel-composer"
      aria-label="Create a reel"
      aria-busy={busy}
    >
      <div className="reel-composer-heading">
        <div>
          <span className="reels-eyebrow">YOUR NEXT MOMENT</span>
          <h2>Create a reel</h2>
        </div>
        <button
          type="button"
          className="reel-close"
          aria-label="Close upload form"
          disabled={busy}
          onClick={onClose}
        >
          <FaTimes />
        </button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (file && !busy) onPublish(file, caption);
        }}
      >
        <div className="reel-composer-grid">
          <div className="reel-file-area">
            <input
              ref={input}
              className="reel-file-input"
              type="file"
              accept="video/mp4,video/webm"
              aria-label="Choose reel video"
              disabled={busy}
              onChange={(event) => {
                select(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {preview ? (
              <>
                <video
                  className="reel-upload-preview"
                  src={preview}
                  controls
                  playsInline
                  preload="metadata"
                />
                <button
                  type="button"
                  className="reel-change-file"
                  disabled={busy}
                  onClick={() => input.current?.click()}
                >
                  Choose a different video
                </button>
                <span className="reel-file-name">
                  {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
                </span>
              </>
            ) : (
              <button
                type="button"
                className={`reel-dropzone ${dragging ? "is-dragging" : ""}`}
                disabled={busy}
                onClick={() => input.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (!busy) select(event.dataTransfer.files?.[0]);
                }}
              >
                <span className="reel-upload-icon">
                  <FaCloudUploadAlt />
                </span>
                <strong>Drop your video here</strong>
                <span>or click to choose a file</span>
                <small>MP4 or WebM · Up to 25 MB</small>
              </button>
            )}
          </div>
          <div className="reel-caption-field">
            <label htmlFor="reel-caption">Tell the story</label>
            <textarea
              id="reel-caption"
              maxLength={1000}
              value={caption}
              disabled={busy}
              placeholder="A little context for your moment…"
              onChange={(event) => setCaption(event.target.value)}
            />
            <span>{caption.length}/1000</span>
            <p>Your reel will be visible to the ConnectHub community.</p>
          </div>
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        <div className="reel-composer-footer">
          <span>Ready when you are.</span>
          <button className="reels-primary" disabled={busy || !file}>
            {busy ? (
              "Uploading…"
            ) : (
              <>
                <FaArrowUp aria-hidden="true" /> Publish reel
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
