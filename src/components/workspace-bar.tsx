import { getCurrentUser } from "@/lib/auth";
import { listUserWorkspaces, resolveWorkspace } from "@/lib/workspace";
import { Badge } from "@/components/ui";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";

/** Active workspace name + role + switcher (streams in behind Suspense). */
export async function WorkspaceBar() {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);

  if (!workspace) {
    return <span className="text-sm text-zinc-500">No workspace yet</span>;
  }

  const memberships = await listUserWorkspaces(user.id);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <WorkspaceSwitcher
        active={{ id: workspace.workspaceId, name: workspace.workspaceName }}
        workspaces={memberships.map((m) => ({
          id: m.workspaceId,
          name: m.workspace.name,
          role: m.role,
        }))}
      />
      <Badge tone={workspace.role === "OWNER" ? "info" : "neutral"}>
        {workspace.role}
      </Badge>
    </div>
  );
}
