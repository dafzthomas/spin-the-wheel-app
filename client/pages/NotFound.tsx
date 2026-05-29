import { Link } from "lakebed/client";

export function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white">
      <h1 className="text-3xl font-bold">Not found</h1>
      <Link to="/" className="text-blue-600 underline">Go home</Link>
    </main>
  );
}
