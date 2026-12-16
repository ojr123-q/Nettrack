"use client";
/** Friendly message if a page crashes (the details go to the server log). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="mb-2 text-2xl font-bold">Something went wrong</h1>
      <p className="mb-4 text-gray-600">{error.message.startsWith("Missing setting") ? error.message : "Please try again. If it keeps happening, check the Logs page."}</p>
      <button onClick={reset} className="rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white">Try again</button>
    </main>
  );
}
