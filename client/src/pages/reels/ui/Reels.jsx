import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaCheck, FaPlay, FaPlus } from "react-icons/fa";
import { apiRequest } from "@/shared/api";
import { useAuth } from "@/entities/session";
import { useResource, useAction } from "@/shared/lib";
import { Feedback, ErrorMessage, Pager } from "@/shared/ui";
import ReelPlayer from "./ReelPlayer.jsx";
import ReelComposer from "./ReelComposer.jsx";
import "./Reels.css";

export default function Reels() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const page = Math.max(
    1,
    Math.min(10000, Number.parseInt(params.get("page"), 10) || 1),
  );
  const setPage = (next) => setParams({ page: String(next) });
  const [composerOpen, setComposerOpen] = useState(false);
  const [updates, setUpdates] = useState({});
  const [notice, setNotice] = useState("");
  const resource = useResource(`/reels?page=${page}`);
  useEffect(() => {
    setUpdates({});
  }, [resource.data]);
  const action = useAction();
  const userId = user._id || user.id;
  const publish = async (file, caption) => {
    const body = new FormData();
    body.append("caption", caption);
    body.append("video", file);
    if (await action.run(() => apiRequest.post("/reels", body))) {
      setComposerOpen(false);
      setPage(1);
      setNotice("Your reel is live.");
      resource.reload();
    }
  };
  const like = async (reel) => {
    const result = await action.run(() =>
      apiRequest.put(`/reels/${reel._id}/like`, {
        liked: !reel.likes.includes(userId),
      }),
    );
    if (result)
      setUpdates((previous) => ({ ...previous, [reel._id]: result.reel }));
  };
  const remove = async (id) => {
    if (
      window.confirm("Delete this reel?") &&
      (await action.run(() => apiRequest.remove(`/reels/${id}`)))
    ) {
      setNotice("Reel deleted.");
      resource.reload();
    }
  };
  return (
    <section className="community-page reels-page">
      <header className="reels-heading">
        <div>
          <span className="reels-eyebrow">
            <span /> THE COMMUNITY, IN MOTION
          </span>
          <h1>Reels</h1>
          <p>Discover what your community is sharing.</p>
        </div>
        <button
          className="reels-primary"
          aria-expanded={composerOpen}
          aria-controls="reel-composer"
          onClick={() => {
            setComposerOpen((open) => !open);
            setNotice("");
          }}
          disabled={action.busy}
        >
          <FaPlus aria-hidden="true" /> Create reel
        </button>
      </header>
      {composerOpen && (
        <ReelComposer
          busy={action.busy}
          onClose={() => setComposerOpen(false)}
          onPublish={publish}
        />
      )}
      <ErrorMessage>{action.error}</ErrorMessage>
      {notice && (
        <p className="reels-notice" role="status">
          <FaCheck aria-hidden="true" /> {notice}
        </p>
      )}
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <>
          {resource.data?.reels.length ? (
            <div className="reels-feed">
              {resource.data.reels.map((reel) => (
                <ReelPlayer
                  key={reel._id}
                  reel={updates[reel._id] || reel}
                  currentUserId={userId}
                  busy={action.busy}
                  onLike={like}
                  onDelete={remove}
                />
              ))}
            </div>
          ) : (
            <div className="reels-empty">
              <div className="reels-empty-art">
                <span />
                <span />
                <span className="reels-empty-play">
                  <FaPlay aria-hidden="true" />
                </span>
              </div>
              <span className="reels-eyebrow">A FRESH START</span>
              <h2>Every moment has a story.</h2>
              <p>
                No reels here yet. Share a glimpse of your day,
                <br className="reels-desktop-break" /> a new idea, or something
                that made you smile.
              </p>
              <button
                className="reels-primary"
                onClick={() => setComposerOpen(true)}
              >
                <FaPlus aria-hidden="true" /> Create the first reel
              </button>
              <small>MP4 or WebM · Up to 25 MB</small>
            </div>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </>
      )}
    </section>
  );
}
