import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  applyGuardedStockChange,
  recordMovement,
  toQuantity,
} from "@/lib/inventory/stock";

export type OrderErrorCode =
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "EMPTY_ORDER"
  | "PRODUCT_NOT_ACTIVE";

export class OrderError extends Error {
  constructor(
    public code: OrderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

type TransitionAction = "order" | "receive" | "cancel";

const ALLOWED: Record<TransitionAction, string[]> = {
  order: ["DRAFT"],
  receive: ["DRAFT", "ORDERED"],
  cancel: ["DRAFT", "ORDERED"],
};

async function nextOrderNumber(tx: Prisma.TransactionClient, workspaceId: string): Promise<string> {
  const count = await tx.purchaseOrder.count({ where: { workspaceId } });
  return `PO-${String(count + 1).padStart(4, "0")}`;
}

/**
 * Create a draft purchase order. Every line must reference an active
 * product in the same workspace; the supplier (optional) too.
 */
export async function createPurchaseOrder(params: {
  workspaceId: string;
  supplierId?: string;
  notes?: string;
  items: Array<{ productId: string; quantity: number; unitCost?: number }>;
}) {
  const { workspaceId, supplierId, notes, items } = params;

  if (items.length === 0) throw new OrderError("EMPTY_ORDER", "Add at least one line item");

  // Validate outside the transaction: these are reads, and keeping the
  // transaction short matters when the database is across the network.
  if (supplierId) {
    const supplier = await db.supplier.findFirst({
      where: { id: supplierId, workspaceId },
      select: { id: true },
    });
    if (!supplier) throw new OrderError("NOT_FOUND", "Supplier not found");
  }

  const products = await db.product.findMany({
    where: { id: { in: items.map((i) => i.productId) }, workspaceId },
    select: { id: true, isActive: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) throw new OrderError("NOT_FOUND", "Product not found");
    if (!product.isActive) {
      throw new OrderError(
        "PRODUCT_NOT_ACTIVE",
        "Archived products cannot be ordered — reactivate them first",
      );
    }
  }

  return db.$transaction(async (tx) => {
    // Retry once on the unlikely race for the per-workspace number.
    for (let attempt = 0; ; attempt++) {
      try {
        return await tx.purchaseOrder.create({
          data: {
            workspaceId,
            supplierId: supplierId ?? null,
            notes,
            number: await nextOrderNumber(tx, workspaceId),
            items: {
              create: items.map((item) => ({
                productId: item.productId,
                quantity: toQuantity(item.quantity),
                unitCost: item.unitCost != null ? new Prisma.Decimal(item.unitCost) : null,
              })),
            },
          },
          include: { items: true, supplier: true },
        });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002" &&
          attempt < 3
        ) {
          continue;
        }
        throw err;
      }
    }
  });
}

/**
 * Move a purchase order through its lifecycle.
 *
 * The status flip is itself a guarded UPDATE (`WHERE status IN (...)`),
 * so two concurrent "receive" calls can never double-apply stock.
 * Receiving writes a RESTOCK movement per line inside the same
 * transaction as the status change.
 */
export async function transitionPurchaseOrder(params: {
  workspaceId: string;
  purchaseOrderId: string;
  action: TransitionAction;
  userId: string;
}): Promise<{ status: string }> {
  const { workspaceId, purchaseOrderId, action, userId } = params;
  const allowedFrom = ALLOWED[action];

  return db.$transaction(async (tx) => {
    if (action === "receive") {
      const flipped = await tx.$queryRaw<Array<{ id: string }>>`
        UPDATE "PurchaseOrder"
        SET "status" = 'RECEIVED',
            "receivedAt" = NOW(),
            "receivedBy" = ${userId},
            "updatedAt" = NOW()
        WHERE "id" = ${purchaseOrderId}
          AND "workspaceId" = ${workspaceId}
          AND "status" IN ('DRAFT', 'ORDERED')
        RETURNING "id"
      `;

      if (flipped.length === 0) {
        const existing = await tx.purchaseOrder.findFirst({
          where: { id: purchaseOrderId, workspaceId },
          select: { status: true },
        });
        if (!existing) throw new OrderError("NOT_FOUND", "Purchase order not found");
        throw new OrderError(
          "INVALID_TRANSITION",
          `Cannot receive an order that is ${existing.status.toLowerCase()}`,
        );
      }

      const order = await tx.purchaseOrder.findFirstOrThrow({
        where: { id: purchaseOrderId },
        include: { items: true },
      });

      // Apply every line: same guarded update as manual adjustments.
      for (const item of order.items) {
        // Stored quantities are already Decimal(14, 3) — no conversion needed.
        const delta = item.quantity;
        const quantityAfter = await applyGuardedStockChange(tx, {
          workspaceId,
          productId: item.productId,
          delta,
        });
        await recordMovement(tx, {
          productId: item.productId,
          userId,
          reason: "RESTOCK",
          delta,
          quantityAfter,
          note: `Received ${order.number}`,
        });
      }

      return { status: "RECEIVED" };
    }

    const updated = await tx.purchaseOrder.updateMany({
      where: {
        id: purchaseOrderId,
        workspaceId,
        status: { in: allowedFrom as ("DRAFT" | "ORDERED" | "CANCELLED")[] },
      },
      data:
        action === "order"
          ? { status: "ORDERED", orderedAt: new Date() }
          : { status: "CANCELLED" },
    });

    if (updated.count === 0) {
      const existing = await tx.purchaseOrder.findFirst({
        where: { id: purchaseOrderId, workspaceId },
        select: { status: true },
      });
      if (!existing) throw new OrderError("NOT_FOUND", "Purchase order not found");
      throw new OrderError(
        "INVALID_TRANSITION",
        `Cannot ${action} an order that is ${existing.status.toLowerCase()}`,
      );
    }

    return { status: action === "order" ? "ORDERED" : "CANCELLED" };
  });
}
