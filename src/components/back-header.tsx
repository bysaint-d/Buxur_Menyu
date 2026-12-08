import Link from "next/link";

export function BackHeader({ name, title }: { name: string; title: string }) {
  return (
    <header className="border-b border-line bg-surface px-5 pb-5 pt-5">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        {name}
      </Link>
      <h1 className="mt-2 text-3xl tracking-tight">{title}</h1>
    </header>
  );
}
