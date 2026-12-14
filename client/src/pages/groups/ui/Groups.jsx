import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "@/shared/api";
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

export function Groups() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const resource = useResource(
    `/groups?page=${page}&q=${encodeURIComponent(q)}&mine=${mine}`,
  );
  const action = useAction();
  const navigate = useNavigate();
  const create = async (e) => {
    e.preventDefault();
    const result = await action.run(() => apiRequest.post("/groups", form));
    if (result) navigate(`/groups/${result.group._id}`);
  };
  return (
    <Page
      title="Groups"
      subtitle="Find a community, join a group, or start your own."
    >
      <details className="community-card">
        <summary>Create a group</summary>
        <form className="community-form" onSubmit={create}>
          <label>
            Group name
            <input
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            Description
            <textarea
              maxLength={1000}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <button disabled={action.busy}>Create group</button>
        </form>
      </details>
      <ErrorMessage>{action.error}</ErrorMessage>
      <Search
        label="Search groups"
        onSearch={(value) => {
          setQ(value);
          setPage(1);
        }}
      />
      <div className="community-tabs">
        <button
          aria-pressed={!mine}
          onClick={() => {
            setMine(false);
            setPage(1);
          }}
        >
          All groups
        </button>
        <button
          aria-pressed={mine}
          onClick={() => {
            setMine(true);
            setPage(1);
          }}
        >
          My groups
        </button>
      </div>
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {resource.data?.groups.map((group) => (
            <article className="community-card" key={group._id}>
              <h2>
                <Link to={`/groups/${group._id}`}>{group.name}</Link>
              </h2>
              <p>{group.description}</p>
              <small>
                {group.memberCount} members ·{" "}
                {group.isOwner
                  ? "Your group"
                  : group.isMember
                    ? "Joined"
                    : "Open to join"}
              </small>
              <Link className="community-link" to={`/groups/${group._id}`}>
                Open group
              </Link>
            </article>
          ))}
          {!resource.data?.groups.length && (
            <Empty>No groups found. Create one to get started.</Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </div>
      )}
    </Page>
  );
}

function GroupPosts({ id }) {
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const resource = useResource(`/groups/${id}/posts?page=${page}`);
  const action = useAction();
  const publish = async (e) => {
    e.preventDefault();
    if (
      await action.run(() => apiRequest.post(`/groups/${id}/posts`, { text }))
    ) {
      setText("");
      setPage(1);
      resource.reload();
    }
  };
  return (
    <>
      <form className="community-form community-card" onSubmit={publish}>
        <label>
          Write a group post
          <textarea
            required
            maxLength={3000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button disabled={action.busy || !text.trim()}>Publish</button>
      </form>
      <ErrorMessage>{action.error}</ErrorMessage>
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {resource.data?.posts.map((post) => (
            <article className="community-card" key={post._id}>
              <Person user={post.user || { username: "Deleted user" }} />
              <p className="community-text">{post.text}</p>
              <small>{new Date(post.createdAt).toLocaleString()}</small>
            </article>
          ))}
          {!resource.data?.posts.length && (
            <Empty>No group posts yet. Start the conversation.</Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </div>
      )}
    </>
  );
}

export function GroupDetail() {
  const { id } = useParams();
  const resource = useResource(`/groups/${id}`);
  const action = useAction();
  const navigate = useNavigate();
  const group = resource.data?.group;
  const membership = async () => {
    if (
      await action.run(() =>
        group.isMember
          ? apiRequest.remove(`/groups/${id}/membership`)
          : apiRequest.put(`/groups/${id}/membership`),
      )
    )
      resource.reload();
  };
  const remove = async () => {
    if (!window.confirm("Delete this group and all its group posts?")) return;
    if (await action.run(() => apiRequest.remove(`/groups/${id}`)))
      navigate("/groups");
  };
  return (
    <Page title={group?.name || "Group"} subtitle={group?.description}>
      <Link to="/groups">← All groups</Link>
      <Feedback resource={resource} />
      <ErrorMessage>{action.error}</ErrorMessage>
      {!resource.loading && !resource.error && group && (
        <>
          <div className="community-card">
            <p>{group.memberCount} members</p>
            <div className="community-actions">
              {!group.isOwner && (
                <button disabled={action.busy} onClick={membership}>
                  {group.isMember ? "Leave group" : "Join group"}
                </button>
              )}
              {group.isOwner && (
                <button
                  className="danger"
                  disabled={action.busy}
                  onClick={remove}
                >
                  Delete group
                </button>
              )}
            </div>
          </div>
          {group.isMember ? (
            <GroupPosts key={id} id={id} />
          ) : (
            <Empty>Join this group to read and publish posts.</Empty>
          )}
        </>
      )}
    </Page>
  );
}
