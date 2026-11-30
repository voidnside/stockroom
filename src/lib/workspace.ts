import "server-only";

import { cookies } from "next/headers";

import { db } from "@/lib/db";

export const ACTIVE_WORKSPACE_COOKIE = "active_workspace";

export type WorkspaceContext = {
  workspaceId: string;
  workspaceName: string;
  role: "OWNER" | "STAFF";
};

/**
 * Resolve the caller's active workspace.
 *
 * Order: `active_workspace` cookie → first membership by creation date.
 * Returns null when the user belongs to no workspace (onboarding case).
 * Every inventory query must be scoped by the returned `workspaceId`.
 */
export async function resolveWorkspace(userId: string): Promise<WorkspaceContext | null> {
  const cookieStore = await cookies();
  const requested = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;

  const memberships = await db.membership.findMany({
    where: { userId },
    include: { workspace: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) return null;

  const active =
    memberships.find((m) => m.workspaceId === requested) ?? memberships[0];

  return {
    workspaceId: active.workspaceId,
    workspaceName: active.workspace.name,
    role: active.role,
  };
}

/** List every workspace the user is a member of (for the switcher). */
export async function listUserWorkspaces(userId: string) {
  return db.membership.findMany({
    where: { userId },
    include: { workspace: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
}
