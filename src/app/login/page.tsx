import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <h1 className="mb-2"><Logo size={40} className="text-3xl" /></h1>
      <p className="mb-6 text-gray-600">Log in with your email. We&apos;ll send you a link, no password needed.</p>
      <LoginForm />
    </main>
  );
}
