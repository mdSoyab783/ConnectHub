import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "@/shared/api";
import { useAuth } from "@/entities/session";
import { Page, Feedback, ErrorMessage } from "@/shared/ui";
import { useResource, useAction } from "@/shared/lib";

export function Settings() {
  const resource = useResource("/users/profile");
  const { updateUser } = useAuth();
  const [form, setForm] = useState({
    fullName: "",
    bio: "",
    college: "",
    location: "",
  });
  const [saved, setSaved] = useState(false);
  const action = useAction();
  useEffect(() => {
    if (resource.data?.user) {
      const u = resource.data.user;
      setForm({
        fullName: u.fullName || "",
        bio: u.bio || "",
        college: u.college || "",
        location: u.location || "",
      });
    }
  }, [resource.data]);
  const submit = async (e) => {
    e.preventDefault();
    setSaved(false);
    const result = await action.run(() =>
      apiRequest.put("/users/profile", form),
    );
    if (result) {
      updateUser(result.user);
      setSaved(true);
    }
  };
  return (
    <Page title="Settings" subtitle="Manage your public profile details.">
      <Feedback resource={resource} />
      <ErrorMessage>{action.error}</ErrorMessage>
      {saved && <p role="status">Profile updated.</p>}
      {!resource.loading && !resource.error && (
        <form className="community-form community-card" onSubmit={submit}>
          {[
            ["fullName", "Full name", 80],
            ["bio", "Bio", 500],
            ["college", "College", 120],
            ["location", "Location", 120],
          ].map(([key, label, max]) => (
            <label key={key}>
              {label}
              <input
                required={key === "fullName"}
                minLength={key === "fullName" ? 2 : undefined}
                maxLength={max}
                value={form[key]}
                onChange={(e) => {
                  setSaved(false);
                  setForm({ ...form, [key]: e.target.value });
                }}
              />
            </label>
          ))}
          <button disabled={action.busy}>Save changes</button>
          <Link to="/profile">Edit profile photos and other details →</Link>
        </form>
      )}
    </Page>
  );
}
