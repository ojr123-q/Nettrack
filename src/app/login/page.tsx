import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-3xl font-bold text-brand-700">Nettrack</h1>
      <p className="mb-6 text-gray-600">Log in with your email. We&apos;ll send you a link, no password needed.</p>
      <LoginForm />
    </main>
  );
}
