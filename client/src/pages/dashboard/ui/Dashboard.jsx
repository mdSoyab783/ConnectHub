import { Link } from "react-router-dom";
import { Page, Feedback } from "@/shared/ui";
import { useResource } from "@/shared/lib";

export default function Dashboard() {
  const resource = useResource("/dashboard");
  return (
    <Page
      title="Dashboard"
      subtitle="Your activity on ConnectHub, calculated from your account."
    >
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <div className="community-stats">
          {Object.entries(resource.data?.stats || {}).map(([name, value]) => (
            <article className="community-card" key={name}>
              <strong>{value}</strong>
              <span>
                {name === "likes"
                  ? "Likes received"
                  : name === "comments"
                    ? "Comments received"
                    : name === "listings"
                      ? "Active listings"
                      : name}
              </span>
            </article>
          ))}
        </div>
      )}
      <div className="community-actions">
        <Link className="community-link" to="/profile">
          Your profile
        </Link>
        <Link className="community-link" to="/groups">
          Explore groups
        </Link>
      </div>
    </Page>
  );
}
