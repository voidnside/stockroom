import type { NextRequest } from "next/server";

import { handle, requireWorkspace } from "@/lib/api";
import { listMovements } from "@/lib/queries/suppliers";

type Ctx = { params: Promise<{ id: string }> };

/** Append-only movement history for a product, newest first. */
export async function GET(_req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const { id } = await ctx.params;

    const movements = await listMovements(workspace.workspaceId, id);
    return Response.json({ movements });
  });
}
