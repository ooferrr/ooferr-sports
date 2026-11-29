"use client";

export default function Error({ error, reset }) {
  return (
    <div className="page">
      <h1>Something went wrong</h1>
      <p className="mu">The site couldn’t load its data. If you run this site, open <a href="/api/health">/api/health</a> to see what is wrong.</p>
      {error?.digest && <p className="mu">Error code: {error.digest}</p>}
      <button className="btn" onClick={() => reset()}>Try again</button>
    </div>
  );
}
