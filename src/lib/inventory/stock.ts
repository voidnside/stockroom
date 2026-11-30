import "server-only";

import { Prisma, type MovementReason } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export type StockErrorCode = "NOT_FOUND" | "NEGATIVE_STOCK" | "INVALID_DELTA";

export class StockError extends Error {
  constructor(
    public code: StockErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "StockError";
  }
}

/** Quantities are stored with 3 decimal places (Decimal(14, 3)). */
const QUANTITY_PRECISION = 3;

export function toQuantity(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(QUANTITY_PRECISION);
}

/**
 * Apply a stock adjustment atomically.
 *
 * The balance update and its ledger row happen in one transaction, and the
 * balance itself is changed with a guarded SQL UPDATE:
 *
 *     UPDATE ... SET quantity = quantity + $delta
 *     WHERE ... AND quantity + $delta >= 0
 *
 * The row lock taken by the UPDATE makes concurrent adjustments safe (no
 * lost updates), while the `>= 0` predicate makes negative stock impossible
 * even if application-level checks are bypassed.
 */
export async function adjustStock(params: {
  workspaceId: string;
  productId: string;
  userId: string;
  delta: number;
  reason: MovementReason;
  note?: string;
}): Promise<{ movementId: string; quantityAfter: Prisma.Decimal }> {
  const { workspaceId, productId, userId, reason, note } = params;
  const delta = toQuantity(params.delta);

  if (delta.isZero()) {
    throw new StockError("INVALID_DELTA", "Quantity change cannot be zero");
  }

  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ quantity: unknown }>>`
      UPDATE "Product"
      SET "quantity" = "quantity" + ${delta.toString()},
          "updatedAt" = NOW()
      WHERE "id" = ${productId}
        AND "workspaceId" = ${workspaceId}
        AND "quantity" + ${delta.toString()} >= 0
      RETURNING "quantity"
    `;

    if (rows.length === 0) {
      // Distinguish "no such product" from "would go negative". The read is
      // only used for the error message; the guarded UPDATE above remains
      // the authority on the actual balance.
      const product = await tx.product.findFirst({
        where: { id: productId, workspaceId },
        select: { id: true, quantity: true },
      });
      if (!product) throw new StockError("NOT_FOUND", "Product not found");
      throw new StockError(
        "NEGATIVE_STOCK",
        `Adjustment of ${delta} would make stock negative (current balance: ${product.quantity})`,
      );
    }

    const quantityAfter = new Prisma.Decimal(String(rows[0].quantity));

    const movement = await tx.stockMovement.create({
      data: {
        productId,
        userId,
        reason,
        delta,
        quantityAfter,
        note,
      },
    });

    return { movementId: movement.id, quantityAfter };
  });
}

/**
 * Create a product together with its opening balance. The INITIAL movement
 * explains where the first quantity came from, so the ledger is complete
 * from day one.
 */
export async function createProductWithInitialStock(params: {
  workspaceId: string;
  userId: string;
  supplierId?: string;
  name: string;
  sku: string;
  description?: string;
  unit: string;
  lowStockThreshold: number;
  initialQuantity: number;
}) {
  const initial = toQuantity(params.initialQuantity);
  const threshold = toQuantity(params.lowStockThreshold);

  return db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        workspaceId: params.workspaceId,
        supplierId: params.supplierId ?? null,
        name: params.name,
        sku: params.sku,
        description: params.description,
        unit: params.unit,
        quantity: initial,
        lowStockThreshold: threshold,
      },
    });

    await tx.stockMovement.create({
      data: {
        productId: product.id,
        userId: params.userId,
        reason: "INITIAL",
        delta: initial,
        quantityAfter: initial,
        note: "Opening balance",
      },
    });

    return product;
  });
}

/** Update product metadata (never the quantity — that goes through adjustStock). */
export async function updateProductMetadata(params: {
  workspaceId: string;
  productId: string;
  data: {
    name?: string;
    sku?: string;
    description?: string | null;
    unit?: string;
    supplierId?: string | null;
    lowStockThreshold?: number;
    isActive?: boolean;
  };
}) {
  const { data } = params;

  // Threshold is metadata, not stock: safe to write directly.
  const payload = {
    ...data,
    ...(data.lowStockThreshold !== undefined
      ? { lowStockThreshold: toQuantity(data.lowStockThreshold) }
      : {}),
  };

  const existing = await db.product.findFirst({
    where: { id: params.productId, workspaceId: params.workspaceId },
    select: { id: true },
  });
  if (!existing) throw new StockError("NOT_FOUND", "Product not found");

  return db.product.update({ where: { id: params.productId }, data: payload });
}
