"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="welcome">
      <h1>Workspace unavailable</h1>
      <p>
        Check the database configuration and migration status. Your saved
        records remain in the database.
      </p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
