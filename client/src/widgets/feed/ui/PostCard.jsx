import { useEffect, useState } from "react";
import { FaHeart, FaRegHeart, FaRegCommentDots, FaBookmark, FaRegBookmark } from "react-icons/fa";
import { apiRequest } from "@/shared/api";

import { useAuth } from "@/entities/session";
import { likePost } from "@/entities/post";
import { Card } from "@/shared/ui";
import { Avatar } from "@/shared/ui";
import { getImageUrl } from "@/shared/lib";
import { CommentSection } from "@/features/post-comments";

import "./PostCard.css";

const PostCard = ({ post, posts, setPosts, onUnsave }) => {
  const { user } = useAuth();

  const [showComments, setShowComments] = useState(false);
  const [isSaved, setIsSaved] = useState(Boolean(post.isSaved));
  const [saving, setSaving] = useState(false);
  const [checkingSaved, setCheckingSaved] = useState(true);
  const [saveError, setSaveError] = useState("");
  useEffect(() => {
    if (!user) return;
    setCheckingSaved(true);
    const controller = new AbortController();
    apiRequest.get(`/saved/${post._id}`, controller.signal).then((data) => {
      if (!controller.signal.aborted) setIsSaved(data.isSaved);
    }).catch((error) => { if (!controller.signal.aborted) setSaveError(error.response?.data?.message || "Could not load saved status."); }).finally(() => { if (!controller.signal.aborted) setCheckingSaved(false); });
    return () => controller.abort();
  }, [post._id, user]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true); setSaveError("");
    try {
      const result = await (isSaved ? apiRequest.remove(`/saved/${post._id}`) : apiRequest.put(`/saved/${post._id}`));
      setIsSaved(result.isSaved);
      if (!result.isSaved) onUnsave?.();
    } catch (error) { setSaveError(error.response?.data?.message || "Could not save this post. Try again."); }
    finally { setSaving(false); }
  };

  const userId = user?._id || user?.id;

  const isLiked = post.likes?.includes(userId);

  const handleLike = async () => {
    const previousPosts = [...posts];

    const updatedPosts = posts.map((p) => {
      if (p._id !== post._id) return p;

      return {
        ...p,
        likes: isLiked
          ? p.likes.filter((id) => id !== userId)
          : [...p.likes, userId],
      };
    });

    setPosts(updatedPosts);

    try {
      await likePost(post._id);
    } catch (error) {
      console.error("Like failed:", error);

      // Rollback
      setPosts(previousPosts);
    }
  };

  return (
    <Card className="post-card">

      {/* ================= Header ================= */}

      <div className="post-header">

        <Avatar
          src={post.user?.profileImage}
          alt={post.user?.username}
          size={45}
          className="profile-image"
        />

        <div className="post-user-info">
          <h4>{post.user?.username}</h4>

          <small>
            {new Date(post.createdAt).toLocaleString()}
          </small>
        </div>

      </div>

      {/* ================= Caption ================= */}

      {post.caption && (
        <div className="post-body">
          <p>{post.caption}</p>
        </div>
      )}

      {/* ================= Post Image ================= */}

      {post.image && (
        <img
          src={getImageUrl(post.image)}
          alt="Post"
          className="post-image"
        />
      )}

      {/* ================= Footer ================= */}

      <div className="post-footer">

        <span>❤️ {post.likes?.length || 0}</span>

        <span>💬 {post.commentsCount || 0}</span>

      </div>

      {/* ================= Actions ================= */}

      <div className="post-actions">
        {user && <button type="button" aria-pressed={isSaved} disabled={saving || checkingSaved} onClick={handleSave}>{isSaved ? <FaBookmark /> : <FaRegBookmark />}{saving ? "Saving…" : isSaved ? "Saved" : "Save"}</button>}

        <button onClick={handleLike}>

          {isLiked ? (
            <>
              <FaHeart color="red" /> Liked
            </>
          ) : (
            <>
              <FaRegHeart /> Like
            </>
          )}

        </button>

        <button
          onClick={() => setShowComments(!showComments)}
        >
          <FaRegCommentDots />

          {showComments ? " Hide" : " Comment"}
        </button>

      </div>

      {/* ================= Comments ================= */}
      {saveError && <p role="alert" className="post-save-error">{saveError}</p>}

      {showComments && (
        <CommentSection postId={post._id} />
      )}

    </Card>
  );
};

export default PostCard;
