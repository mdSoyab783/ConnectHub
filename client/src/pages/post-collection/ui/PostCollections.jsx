import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PostCard } from "@/widgets/feed";
import { Page, Feedback, Empty, Pager } from "@/shared/ui";
import { useResource } from "@/shared/lib";

export default function PostCollections({ kind }) {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const resource = useResource(
    kind === "post" ? `/posts/${id}` : `/${kind}?page=${page}`,
  );
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    if (resource.data)
      setPosts(
        resource.data.posts || (resource.data.post ? [resource.data.post] : []),
      );
  }, [resource.data]);
  const title =
    kind === "saved" ? "Saved" : kind === "memories" ? "Memories" : "Post";
  return (
    <Page
      title={title}
      subtitle={
        kind === "saved"
          ? "Posts you bookmarked. Only you can see this collection."
          : kind === "memories"
            ? "Your posts from this day in previous years, using UTC dates."
            : "Join the conversation."
      }
    >
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              posts={posts}
              setPosts={setPosts}
              onUnsave={
                kind === "saved"
                  ? () =>
                      setPosts((items) =>
                        items.filter((p) => p._id !== post._id),
                      )
                  : undefined
              }
            />
          ))}
          {posts.length === 0 && (
            <Empty>
              {kind === "saved"
                ? "No saved posts yet. Use Save on a post to keep it here."
                : "No memories for today. Posts from earlier years will appear on their anniversary."}
            </Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </div>
      )}
    </Page>
  );
}
