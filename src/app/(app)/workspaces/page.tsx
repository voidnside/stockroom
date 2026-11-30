import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { listUserWorkspaces, resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { Badge, Card, CardHeader, EmptyState, Skeleton } from "@/components/ui";
import {
  MemberAddForm,
  SwitchWorkspaceButton,
  WorkspaceCreateForm,
} from "@/components/workspace-forms";

export const metadata = { title: "Workspaces" };

export default function WorkspacesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Workspaces
        </h1>
        <p className="text-sm text-zinc-500">
          Each workspace is a separate business inventory with its own members.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <WorkspacesContent />
      </Suspense>
    </div>
  );
}

async function WorkspacesContent() {
  const user = await getCurrentUser();
  const active = await resolveWorkspace(user.id);
  const memberships = await listUserWorkspaces(user.id);

  const members = active
    ? await db.membership.findMany({
        where: { workspaceId: active.workspaceId },
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      })
    : [];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader
            title="Your workspaces"
            description="Switching changes the inventory you are viewing"
          />
          {memberships.length === 0 ? (
            <EmptyState
              title="No workspaces"
              description="Create the first one with the form."
            />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {memberships.map((membership) => {
                const isActive = active?.workspaceId === membership.workspaceId;
                return (
                  <li
                    key={membership.id}
                    className="flex items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-zinc-900">
                        {membership.workspace.name}
                      </span>
                      <Badge tone={membership.role === "OWNER" ? "info" : "neutral"}>
                        {membership.role}
                      </Badge>
                      {isActive ? <Badge tone="success">active</Badge> : null}
                    </div>
                    {isActive ? null : (
                      <SwitchWorkspaceButton workspaceId={membership.workspaceId} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Members"
            description={
              active
                ? `People with access to ${active.workspaceName}`
                : "No active workspace"
            }
          />
          {!active ? (
            <EmptyState
              title="No active workspace"
              description="Create one to start inviting people."
            />
          ) : (
            <div className="divide-y divide-zinc-100">
              <ul>
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-4 px-5 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-900">
                        {member.user.name ?? member.user.email}
                        {member.user.name ? (
                          <span className="ml-2 font-normal text-zinc-400">
                            {member.user.email}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge
                        tone={member.role === "OWNER" ? "info" : "neutral"}
                      >
                        {member.role}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
              {active.role === "OWNER" ? (
                <div className="p-5">
                  <h3 className="mb-3 text-sm font-medium text-zinc-700">
                    Add a member
                  </h3>
                  <MemberAddForm workspaceId={active.workspaceId} />
                </div>
              ) : (
                <p className="px-5 py-4 text-sm text-zinc-500">
                  Only owners can add members.
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      <div>
        <Card className="p-6">
          <CardHeader
            title="New workspace"
            description="e.g. another store or warehouse"
          />
          <div className="pt-5">
            <WorkspaceCreateForm />
          </div>
        </Card>
      </div>
    </div>
  );
}
