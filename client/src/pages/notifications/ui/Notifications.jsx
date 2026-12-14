import { Link } from "react-router-dom";
import { apiRequest } from "@/shared/api";
import { Page, Feedback, ErrorMessage, Empty } from "@/shared/ui";
import { useResource, useAction } from "@/shared/lib";
import { Person } from "@/entities/user";

const notificationText = {
  follow: "started following you",
  like: "liked your post",
  comment: "commented on your post",
  message: "sent you a message",
};
const target = (n) =>
  n.conversation
    ? `/chat/${n.conversation._id || n.conversation}`
    : n.post
      ? `/posts/${n.post._id || n.post}`
      : n.sender
        ? `/users/${n.sender._id}`
        : "/";
export function Notifications() {
  const resource = useResource("/notifications");
  const action = useAction();
  const mark = async (id) => {
    if (
      await action.run(() =>
        apiRequest.put(
          id ? `/notifications/${id}/read` : "/notifications/read-all",
        ),
      )
    )
      resource.reload();
  };
  return (
    <Page title="Notifications" subtitle="Updates from your community.">
      <button disabled={action.busy} onClick={() => mark()}>
        Mark all read
      </button>
      <ErrorMessage>{action.error}</ErrorMessage>
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stack">
          {resource.data?.notifications.map((n) => (
            <article
              className={`community-card ${!n.isRead ? "community-unread" : ""}`}
              key={n._id}
            >
              {n.sender && <Person user={n.sender} />}
              <p>{notificationText[n.type] || "sent you a notification"}</p>
              <small>{new Date(n.createdAt).toLocaleString()}</small>
              <div className="community-actions">
                <Link className="community-link" to={target(n)}>
                  View
                </Link>
                {!n.isRead && (
                  <button
                    className="secondary"
                    disabled={action.busy}
                    onClick={() => mark(n._id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </article>
          ))}
          {!resource.data?.notifications.length && (
            <Empty>You’re all caught up.</Empty>
          )}
        </div>
      )}
    </Page>
  );
}
