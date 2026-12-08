import Link from "next/link";

export default function NotFound() {
  return (
    <div className="guest px-4 py-16">
      <h1 className="text-3xl">404</h1>
      <Link className="mt-4 inline-block text-brand" href="/">Ana səhifə</Link>
    </div>
  );
}
