import type { ReactNode } from "react";
import { Suspense } from "react";

import { Sidebar, SidebarShell } from "@/components/sidebar";
import { UserArea } from "@/components/user-area";
import { WorkspaceBar } from "@/components/workspace-bar";
import { Skeleton } from "@/components/ui";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      {/* `usePathname` is runtime data: shell prerenders, highlight streams. */}
      <Suspense fallback={<SidebarShell />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-6">
          {/* Session reads stream in behind boundaries (Cache Components). */}
          <Suspense fallback={<Skeleton className="h-5 w-40" />}>
            <WorkspaceBar />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-8 w-32" />}>
            <UserArea />
          </Suspense>
        </header>
        <main className="min-w-0 flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
