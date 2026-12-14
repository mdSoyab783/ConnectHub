import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "@/shared/api";
import { createConversation } from "@/entities/chat";
import {
  Page,
  Feedback,
  ErrorMessage,
  Empty,
  Pager,
  Search,
} from "@/shared/ui";
import { useResource, useAction } from "@/shared/lib";
import { Person } from "@/entities/user";

export default function Friends() {
  const [tab, setTab] = useState("following");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const resource = useResource(
    `/friends?tab=${tab}&q=${encodeURIComponent(q)}&page=${page}`,
  );
  const action = useAction();
  const navigate = useNavigate();
  const follow = (user) =>
    action.run(async () => {
      await apiRequest.put(
        `/users/${user._id}/${user.isFollowing ? "unfollow" : "follow"}`,
      );
      resource.reload();
      return true;
    });
  const message = (id) =>
    action.run(async () => {
      const data = await createConversation(id);
      navigate(`/chat/${data.conversation._id}`);
      return true;
    });
  return (
    <Page
      title="Friends"
      subtitle="Find people and keep up with your connections. Friends use ConnectHub’s follow system."
    >
      <div className="community-tabs">
        {[
          ["following", "Following"],
          ["followers", "Followers"],
          ["discover", "Discover people"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Search
        label="Search people"
        onSearch={(value) => {
          setQ(value);
          setPage(1);
        }}
      />
      <Feedback resource={resource} />
      <ErrorMessage>{action.error}</ErrorMessage>
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {resource.data?.users.map((user) => (
            <article className="community-card" key={user._id}>
              <Person user={user} />
              <p>{user.bio}</p>
              <div className="community-actions">
                <button disabled={action.busy} onClick={() => follow(user)}>
                  {user.isFollowing ? "Unfollow" : "Follow"}
                </button>
                <button
                  className="secondary"
                  disabled={action.busy}
                  onClick={() => message(user._id)}
                >
                  Message
                </button>
              </div>
            </article>
          ))}
          {resource.data?.users.length === 0 && (
            <Empty>
              {q
                ? "No people match your search."
                : "No people here yet. Try Discover people."}
            </Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </div>
      )}
    </Page>
  );
}
