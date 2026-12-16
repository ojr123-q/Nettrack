import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="mb-2 text-2xl font-bold">Page not found</h1>
      <p className="mb-4 text-gray-600">It may have been deleted, or you might not have access to it.</p>
      <Link href="/dashboard" className="underline">Back to the dashboard</Link>
    </main>
  );
}
