"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="guest px-4 py-16">
      <h1 className="text-2xl">Xəta</h1>
      <p className="mt-3 text-sm">{error.message}</p>
      <button className="btn btn-brand mt-4" type="button" onClick={reset}>Yenidən</button>
    </div>
  );
}
