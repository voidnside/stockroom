import type { NextRequest } from "next/server";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { adjustStock, StockError } from "@/lib/inventory/stock";
import { adjustmentSchema } from "@/lib/validation/adjustment";

type Ctx = { params: Promise<{ id: string }> };

/** Record a stock adjustment for a product. */
export async function POST(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { userId, workspace } = await requireWorkspace("stock.adjust");
    const { id } = await ctx.params;

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(adjustmentSchema, body);

    try {
      const result = await adjustStock({
        workspaceId: workspace.workspaceId,
        productId: id,
        userId,
        delta: input.delta,
        reason: input.reason,
        note: input.note,
      });
      return Response.json(result, { status: 201 });
    } catch (err) {
      if (err instanceof StockError) {
        throw new ApiError(err.code === "NOT_FOUND" ? 404 : 400, err.message);
      }
      throw err;
    }
  });
}
