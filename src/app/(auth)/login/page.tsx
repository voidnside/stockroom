import Link from "next/link";

import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold text-zinc-900">Sign in</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Welcome back — enter your details.
      </p>
      <div className="mt-5">
        <LoginForm />
      </div>
      <p className="mt-5 text-center text-sm text-zinc-500">
        No account yet?{" "}
        <Link
          href="/register"
          className="font-medium text-emerald-700 hover:text-emerald-800"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
