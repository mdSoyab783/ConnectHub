import { useState } from "react";
import "./community.css";

export function Page({ title, subtitle, children }) {
  return (
    <section className="community-page">
      <header className="community-heading">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}
export function Feedback({ resource }) {
  if (resource.loading)
    return (
      <p role="status" className="community-empty">
        Loading…
      </p>
    );
  if (resource.error)
    return (
      <div role="alert" className="community-error">
        <p>{resource.error}</p>
        <button onClick={resource.reload}>Try again</button>
      </div>
    );
  return null;
}
export function ErrorMessage({ children }) {
  return children ? (
    <p className="community-error" role="alert">
      {children}
    </p>
  ) : null;
}
export function Empty({ children }) {
  return <p className="community-empty">{children}</p>;
}
export function Pager({ data, page, setPage }) {
  if (!data || (page === 1 && !data.hasMore)) return null;
  return (
    <nav className="community-pager" aria-label="Pagination">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span>Page {page}</span>
      <button disabled={!data.hasMore} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
export function Search({ label, onSearch }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="community-search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(value.trim());
      }}
    >
      <input
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button>Search</button>
    </form>
  );
}
