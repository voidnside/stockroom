"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type WorkspaceOption = { id: string; name: string; role: "OWNER" | "STAFF" };

/** Dropdown that switches the active workspace via POST /api/workspaces/active. */
export function WorkspaceSwitcher({
  active,
  workspaces,
}: {
  active: { id: string; name: string };
  workspaces: WorkspaceOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function switchTo(id: string) {
    if (id === active.id) {
      setOpen(false);
      return;
    }
    setPending(true);
    const res = await fetch("/api/workspaces/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: id }),
    });
    setPending(false);
    if (res.ok) {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={pending}
        className="flex max-w-56 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
      >
        <span className="truncate">{active.name}</span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open ? (
        <div className="absolute left-0 top-full z-20 mt-1 w-60 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-lg">
          <div className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
            Switch workspace
          </div>
          <ul className="max-h-64 overflow-auto pb-1">
            {workspaces.map((ws) => (
              <li key={ws.id}>
                <button
                  type="button"
                  onClick={() => switchTo(ws.id)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                    ws.id === active.id
                      ? "font-medium text-emerald-700"
                      : "text-zinc-700"
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  <span className="text-xs text-zinc-400">{ws.role}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
