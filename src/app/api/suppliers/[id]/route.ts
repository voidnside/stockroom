import type { NextRequest } from "next/server";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { db } from "@/lib/db";
import { supplierSchema } from "@/lib/validation/supplier";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace("supplier.update");
    const { id } = await ctx.params;

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(supplierSchema.partial(), body);

    const existing = await db.supplier.findFirst({
      where: { id, workspaceId: workspace.workspaceId },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Supplier not found");

    const supplier = await db.supplier.update({ where: { id }, data: input });
    return Response.json({ supplier });
  });
}
