import Link from "next/link";

import { RegisterForm } from "./register-form";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold text-zinc-900">Create your account</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Your first workspace is created automatically.
      </p>
      <div className="mt-5">
        <RegisterForm />
      </div>
      <p className="mt-5 text-center text-sm text-zinc-500">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-medium text-emerald-700 hover:text-emerald-800"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
