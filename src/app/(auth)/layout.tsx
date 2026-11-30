import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-lg font-bold text-white">
            S
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
              Stockroom
            </h1>
            <p className="text-sm text-zinc-500">
              Inventory management for small businesses
            </p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
