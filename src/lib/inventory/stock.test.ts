import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import {
  StockError,
  adjustStock,
  createProductWithInitialStock,
} from "@/lib/inventory/stock";
import { cleanDb, makeWorkspace, type WorkspaceFixture } from "../../../tests/helpers";

let ws: WorkspaceFixture;

beforeEach(async () => {
  await cleanDb();
  ws = await makeWorkspace();
});

async function makeProduct(initialQuantity = 10) {
  return createProductWithInitialStock({
    workspaceId: ws.workspaceId,
    userId: ws.userId,
    name: "Cordless Drill",
    sku: "TOOL-001",
    unit: "unit",
    lowStockThreshold: 5,
    initialQuantity,
  });
}

describe("createProductWithInitialStock", () => {
  it("stores the opening balance and records an INITIAL movement", async () => {
    const product = await makeProduct(24);

    expect(Number(product.quantity)).toBe(24);

    const movements = await db.stockMovement.findMany({
      where: { productId: product.id },
    });
    expect(movements).toHaveLength(1);
    expect(movements[0].reason).toBe("INITIAL");
    expect(Number(movements[0].delta)).toBe(24);
    expect(Number(movements[0].quantityAfter)).toBe(24);
    expect(movements[0].note).toBe("Opening balance");
  });

  it("supports decimal quantities", async () => {
    const product = await makeProduct(22.5);
    expect(Number(product.quantity)).toBe(22.5);
  });
});

describe("adjustStock", () => {
  it("applies a positive change and appends a ledger row", async () => {
    const product = await makeProduct(10);

    const result = await adjustStock({
      workspaceId: ws.workspaceId,
      productId: product.id,
      userId: ws.userId,
      delta: 5,
      reason: "RESTOCK",
      note: "PO-123",
    });

    expect(Number(result.quantityAfter)).toBe(15);

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(15);

    const movement = await db.stockMovement.findUniqueOrThrow({
      where: { id: result.movementId },
    });
    expect(movement.reason).toBe("RESTOCK");
    expect(Number(movement.delta)).toBe(5);
    expect(Number(movement.quantityAfter)).toBe(15);
    expect(movement.note).toBe("PO-123");
  });

  it("applies a negative change within available stock", async () => {
    const product = await makeProduct(10);

    await adjustStock({
      workspaceId: ws.workspaceId,
      productId: product.id,
      userId: ws.userId,
      delta: -4,
      reason: "SALE",
    });

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(6);
  });

  it("refuses to go negative and leaves state untouched", async () => {
    const product = await makeProduct(10);

    await expect(
      adjustStock({
        workspaceId: ws.workspaceId,
        productId: product.id,
        userId: ws.userId,
        delta: -1000,
        reason: "SALE",
      }),
    ).rejects.toMatchObject({ code: "NEGATIVE_STOCK" } satisfies Partial<StockError>);

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(10);

    // No movement may exist for the rejected change.
    const movements = await db.stockMovement.count({
      where: { productId: product.id },
    });
    expect(movements).toBe(1); // only INITIAL
  });

  it("refuses a change that dips below zero mid-way (10 − 10 is fine, 10 − 10.001 is not)", async () => {
    const product = await makeProduct(10);

    await expect(
      adjustStock({
        workspaceId: ws.workspaceId,
        productId: product.id,
        userId: ws.userId,
        delta: -10.001,
        reason: "SALE",
      }),
    ).rejects.toMatchObject({ code: "NEGATIVE_STOCK" });
  });

  it("allows draining exactly to zero", async () => {
    const product = await makeProduct(10);

    const result = await adjustStock({
      workspaceId: ws.workspaceId,
      productId: product.id,
      userId: ws.userId,
      delta: -10,
      reason: "SALE",
    });

    expect(Number(result.quantityAfter)).toBe(0);
  });

  it("rejects a zero delta", async () => {
    const product = await makeProduct(10);

    await expect(
      adjustStock({
        workspaceId: ws.workspaceId,
        productId: product.id,
        userId: ws.userId,
        delta: 0,
        reason: "CORRECTION",
      }),
    ).rejects.toMatchObject({ code: "INVALID_DELTA" });
  });

  it("cannot touch products from another workspace", async () => {
    const other = await makeWorkspace("Other Biz");
    const product = await makeProduct(10);

    await expect(
      adjustStock({
        workspaceId: other.workspaceId, // caller's workspace ≠ product's
        productId: product.id,
        userId: other.userId,
        delta: 5,
        reason: "RESTOCK",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(10);
  });

  it("lets exactly one of two concurrent negative-going adjustments win", async () => {
    const product = await makeProduct(10);

    const attempt = () =>
      adjustStock({
        workspaceId: ws.workspaceId,
        productId: product.id,
        userId: ws.userId,
        delta: -6,
        reason: "SALE",
      });

    const results = await Promise.allSettled([attempt(), attempt()]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    // 10 − 6 succeeds once; the second must be blocked by the row lock.
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(
      (rejected[0] as PromiseRejectedResult).reason,
    ).toMatchObject({ code: "NEGATIVE_STOCK" });

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(4);
  });

  it("keeps the ledger consistent with the stored balance", async () => {
    const product = await makeProduct(20);

    // Track creation order explicitly — timestamps can collide within a ms.
    const initial = await db.stockMovement.findFirstOrThrow({
      where: { productId: product.id, reason: "INITIAL" },
    });
    const orderedIds = [initial.id];

    for (const [delta, reason] of [
      [-5, "SALE"],
      [10, "RESTOCK"],
      [-3, "DAMAGE"],
      [2, "RETURN"],
    ] as const) {
      const result = await adjustStock({
        workspaceId: ws.workspaceId,
        productId: product.id,
        userId: ws.userId,
        delta,
        reason,
      });
      orderedIds.push(result.movementId);
    }

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    const movements = await db.stockMovement.findMany({
      where: { productId: product.id },
    });
    expect(movements).toHaveLength(orderedIds.length);

    const ledgerSum = movements.reduce((sum, m) => sum + Number(m.delta), 0);
    expect(ledgerSum).toBe(Number(fresh.quantity));
    expect(Number(fresh.quantity)).toBe(24);

    // Each row's quantityAfter must equal the running sum up to that point.
    const byId = new Map(movements.map((m) => [m.id, m]));
    let running = 0;
    for (const id of orderedIds) {
      const movement = byId.get(id)!;
      running += Number(movement.delta);
      expect(Number(movement.quantityAfter)).toBeCloseTo(running, 3);
    }
  });
});
