import type { NextRequest } from "next/server";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { OrderError, transitionPurchaseOrder } from "@/lib/inventory/purchase-orders";
import { transitionPurchaseOrderSchema } from "@/lib/validation/purchase-order";

type Ctx = { params: Promise<{ id: string }> };

/** Lifecycle transitions: order → receive (writes stock) → terminal. */
export async function POST(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { userId, workspace } = await requireWorkspace("purchaseorder.manage");
    const { id } = await ctx.params;

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(transitionPurchaseOrderSchema, body);

    try {
      const result = await transitionPurchaseOrder({
        workspaceId: workspace.workspaceId,
        purchaseOrderId: id,
        action: input.action,
        userId,
      });
      return Response.json(result);
    } catch (err) {
      if (err instanceof OrderError) {
        throw new ApiError(err.code === "NOT_FOUND" ? 404 : 409, err.message);
      }
      throw err;
    }
  });
}
