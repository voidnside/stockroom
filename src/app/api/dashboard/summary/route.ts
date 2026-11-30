import { handle, requireWorkspace } from "@/lib/api";
import { getDashboardSummary } from "@/lib/queries/dashboard";

export async function GET() {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const summary = await getDashboardSummary(workspace.workspaceId);
    return Response.json(summary);
  });
}
