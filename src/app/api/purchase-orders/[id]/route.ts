import type { NextRequest } from "next/server";

import { ApiError, handle, requireWorkspace } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const { id } = await ctx.params;

    const order = await db.purchaseOrder.findFirst({
      where: { id, workspaceId: workspace.workspaceId },
      include: {
        supplier: true,
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true } },
          },
        },
      },
    });
    if (!order) throw new ApiError(404, "Purchase order not found");

    return Response.json({ order });
  });
}
