import type { NextRequest } from "next/server";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import type { PurchaseOrderStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { OrderError, createPurchaseOrder } from "@/lib/inventory/purchase-orders";
import { createPurchaseOrderSchema } from "@/lib/validation/purchase-order";

const STATUSES: readonly string[] = ["DRAFT", "ORDERED", "RECEIVED", "CANCELLED"];

export async function GET(req: NextRequest) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();

    const status = req.nextUrl.searchParams.get("status");
    const orders = await db.purchaseOrder.findMany({
      where: {
        workspaceId: workspace.workspaceId,
        ...(status && STATUSES.includes(status)
          ? { status: status as PurchaseOrderStatus }
          : {}),
      },
      include: {
        supplier: { select: { name: true } },
        items: { select: { quantity: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return Response.json({ orders });
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { workspace } = await requireWorkspace("purchaseorder.manage");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(createPurchaseOrderSchema, body);

    try {
      const order = await createPurchaseOrder({
        workspaceId: workspace.workspaceId,
        supplierId: input.supplierId,
        notes: input.notes,
        items: input.items,
      });
      return Response.json({ order }, { status: 201 });
    } catch (err) {
      if (err instanceof OrderError) throw new ApiError(400, err.message);
      throw err;
    }
  });
}
