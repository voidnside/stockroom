import "server-only";

import { Prisma, type MovementReason } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export type StockErrorCode =
  | "NOT_FOUND"
  | "NEGATIVE_STOCK"
  | "INVALID_DELTA";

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

type Tx = Prisma.TransactionClient;

/**
 * Apply a guarded quantity change inside an existing transaction.
 *
 * The balance itself is changed with a guarded SQL UPDATE:
 *
 *     UPDATE ... SET quantity = quantity + $delta
 *     WHERE ... AND quantity + $delta >= 0
 *
 * The row lock taken by the UPDATE makes concurrent adjustments safe (no
 * lost updates), while the `>= 0` predicate makes negative stock impossible
 * even if application-level checks are bypassed. Returns the new balance.
 */
export async function applyGuardedStockChange(
  tx: Tx,
  params: { workspaceId: string; productId: string; delta: Prisma.Decimal },
): Promise<Prisma.Decimal> {
  const { workspaceId, productId, delta } = params;

  if (delta.isZero()) {
    throw new StockError("INVALID_DELTA", "Quantity change cannot be zero");
  }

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

  return new Prisma.Decimal(String(rows[0].quantity));
}

/** Append one ledger row. Movements are never updated or deleted. */
export async function recordMovement(
  tx: Tx,
  params: {
    productId: string;
    userId: string;
    reason: MovementReason;
    delta: Prisma.Decimal;
    quantityAfter: Prisma.Decimal;
    note?: string;
  },
) {
  return tx.stockMovement.create({ data: params });
}

/**
 * Apply a stock adjustment atomically: guarded balance update + ledger row
 * in one transaction.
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

  return db.$transaction(async (tx) => {
    const quantityAfter = await applyGuardedStockChange(tx, {
      workspaceId,
      productId,
      delta,
    });

    const movement = await recordMovement(tx, {
      productId,
      userId,
      reason,
      delta,
      quantityAfter,
      note,
    });

    return { movementId: movement.id, quantityAfter };
  });
}

/**
 * Create a product together with its opening balance, inside an existing
 * transaction (used by single-create and the CSV importer alike).
 */
export async function createProductInTransaction(
  tx: Tx,
  params: {
    workspaceId: string;
    userId: string;
    supplierId?: string;
    name: string;
    sku: string;
    description?: string;
    unit: string;
    lowStockThreshold: number;
    initialQuantity: number;
  },
) {
  const initial = toQuantity(params.initialQuantity);
  const threshold = toQuantity(params.lowStockThreshold);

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

  await recordMovement(tx, {
    productId: product.id,
    userId: params.userId,
    reason: "INITIAL",
    delta: initial,
    quantityAfter: initial,
    note: "Opening balance",
  });

  return product;
}

/** Create a product + opening balance in its own transaction. */
export async function createProductWithInitialStock(
  params: Parameters<typeof createProductInTransaction>[1],
) {
  return db.$transaction((tx) => createProductInTransaction(tx, params));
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
