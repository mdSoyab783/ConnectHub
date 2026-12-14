import { useRef, useState } from "react";
import { apiRequest } from "@/shared/api";
import { useAuth } from "@/entities/session";
import { getImageUrl } from "@/shared/lib";
import { Page, Feedback, ErrorMessage, Empty, Pager } from "@/shared/ui";
import { useResource, useAction } from "@/shared/lib";
import { Person } from "@/entities/user";

export default function Reels() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState(null);
  const resource = useResource(`/reels?page=${page}`);
  const action = useAction();
  const input = useRef(null);
  const upload = async (e) => {
    e.preventDefault();
    if (!file || file.size > 25 * 1024 * 1024) return;
    const body = new FormData();
    body.append("caption", caption);
    body.append("video", file);
    if (await action.run(() => apiRequest.post("/reels", body))) {
      setCaption("");
      setFile(null);
      input.current.value = "";
      setPage(1);
      resource.reload();
    }
  };
  const like = async (reel) => {
    const liked = reel.likes.includes(user._id || user.id);
    if (
      await action.run(() =>
        apiRequest.put(`/reels/${reel._id}/like`, { liked: !liked }),
      )
    )
      resource.reload();
  };
  const remove = async (id) => {
    if (
      window.confirm("Delete this reel?") &&
      (await action.run(() => apiRequest.remove(`/reels/${id}`)))
    )
      resource.reload();
  };
  return (
    <Page
      title="Reels"
      subtitle="Share a moment. Upload an MP4 or WebM video up to 25 MB."
    >
      <form className="community-card community-form" onSubmit={upload}>
        <label>
          Video
          <input
            ref={input}
            type="file"
            accept="video/mp4,video/webm"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
        <label>
          Caption
          <textarea
            maxLength={1000}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </label>
        {file?.size > 25 * 1024 * 1024 && (
          <ErrorMessage>Video must be 25 MB or smaller.</ErrorMessage>
        )}
        <button disabled={action.busy || !file || file.size > 25 * 1024 * 1024}>
          {action.busy ? "Working…" : "Share reel"}
        </button>
      </form>
      <ErrorMessage>{action.error}</ErrorMessage>
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {resource.data?.reels.map((reel) => (
            <article className="community-card community-reel" key={reel._id}>
              <Person user={reel.user || { username: "Deleted user" }} />
              <video
                controls
                playsInline
                preload="metadata"
                src={getImageUrl(reel.video)}
                aria-label={reel.caption || "Reel"}
              />
              <p className="community-text">{reel.caption}</p>
              <div className="community-actions">
                <button
                  aria-pressed={reel.likes.includes(user._id || user.id)}
                  disabled={action.busy}
                  onClick={() => like(reel)}
                >
                  {reel.likes.includes(user._id || user.id)
                    ? "♥ Liked"
                    : "♡ Like"}{" "}
                  · {reel.likes.length}
                </button>
                {reel.user?._id === (user._id || user.id) && (
                  <button
                    className="danger"
                    disabled={action.busy}
                    onClick={() => remove(reel._id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </article>
          ))}
          {!resource.data?.reels.length && (
            <Empty>No reels yet. Share the first one.</Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </div>
      )}
    </Page>
  );
}
