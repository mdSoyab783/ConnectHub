import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/entities/session";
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

const initial = {
  title: "",
  description: "",
  price: "",
  currency: "NPR",
  location: "",
  image: "",
};
export default function Marketplace() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(false);
  const resource = useResource(
    `/marketplace?page=${page}&q=${encodeURIComponent(q)}&mine=${mine}`,
  );
  const action = useAction();
  const submit = async (e) => {
    e.preventDefault();
    if (
      await action.run(() =>
        apiRequest.post("/marketplace", { ...form, price: Number(form.price) }),
      )
    ) {
      setForm(initial);
      setPage(1);
      resource.reload();
    }
  };
  const mark = async (listing) => {
    if (
      await action.run(() =>
        apiRequest.patch(`/marketplace/${listing._id}`, {
          status: listing.status === "available" ? "sold" : "available",
        }),
      )
    )
      resource.reload();
  };
  const remove = async (id) => {
    if (
      window.confirm("Delete this listing?") &&
      (await action.run(() => apiRequest.remove(`/marketplace/${id}`)))
    )
      resource.reload();
  };
  const contact = (id) =>
    action.run(async () => {
      const data = await createConversation(id);
      navigate(`/chat/${data.conversation._id}`);
      return true;
    });
  const field = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  return (
    <Page
      title="Marketplace"
      subtitle="Buy and sell within the community. Contact sellers through ConnectHub messages."
    >
      <details className="community-card">
        <summary>Create a listing</summary>
        <form className="community-form" onSubmit={submit}>
          <label>
            Title
            <input
              required
              maxLength={120}
              value={form.title}
              onChange={(e) => field("title", e.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              maxLength={3000}
              value={form.description}
              onChange={(e) => field("description", e.target.value)}
            />
          </label>
          <div className="community-form-row">
            <label>
              Price
              <input
                type="number"
                required
                min="0"
                max="1000000000"
                step="0.01"
                value={form.price}
                onChange={(e) => field("price", e.target.value)}
              />
            </label>
            <label>
              Currency
              <select
                value={form.currency}
                onChange={(e) => field("currency", e.target.value)}
              >
                {["NPR", "USD", "INR"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Location
            <input
              maxLength={120}
              value={form.location}
              onChange={(e) => field("location", e.target.value)}
            />
          </label>
          <label>
            Photo URL (optional, HTTPS)
            <input
              type="url"
              maxLength={2000}
              placeholder="https://…"
              value={form.image}
              onChange={(e) => field("image", e.target.value)}
            />
          </label>
          <button disabled={action.busy}>Publish listing</button>
        </form>
      </details>
      <ErrorMessage>{action.error}</ErrorMessage>
      <Search
        label="Search listings"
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
          Available items
        </button>
        <button
          aria-pressed={mine}
          onClick={() => {
            setMine(true);
            setPage(1);
          }}
        >
          My listings
        </button>
      </div>
      <Feedback resource={resource} />
      {!resource.loading && !resource.error && (
        <>
          <div className="community-market-grid">
            {resource.data?.listings.map((listing) => {
              const own = listing.seller?._id === (user._id || user.id);
              return (
                <article className="community-card" key={listing._id}>
                  {listing.image && (
                    <img
                      className="community-listing-image"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      src={listing.image}
                      alt={listing.title}
                    />
                  )}
                  <h2>{listing.title}</h2>
                  <strong>
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: listing.currency,
                    }).format(listing.price)}
                  </strong>
                  <p>
                    {listing.location} · {listing.status}
                  </p>
                  <p className="community-text">{listing.description}</p>
                  {listing.seller && <Person user={listing.seller} />}
                  <div className="community-actions">
                    {own ? (
                      <>
                        <button
                          disabled={action.busy}
                          onClick={() => mark(listing)}
                        >
                          {listing.status === "available"
                            ? "Mark sold"
                            : "Relist"}
                        </button>
                        <button
                          className="danger"
                          disabled={action.busy}
                          onClick={() => remove(listing._id)}
                        >
                          Delete
                        </button>
                      </>
                    ) : (
                      <button
                        disabled={
                          action.busy ||
                          !listing.seller ||
                          listing.status !== "available"
                        }
                        onClick={() => contact(listing.seller._id)}
                      >
                        Contact seller
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {!resource.data?.listings.length && (
            <Empty>No listings found. Add an item you want to sell.</Empty>
          )}
          <Pager data={resource.data} page={page} setPage={setPage} />
        </>
      )}
    </Page>
  );
}
