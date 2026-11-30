import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import {
  OrderError,
  createPurchaseOrder,
  transitionPurchaseOrder,
} from "@/lib/inventory/purchase-orders";
import { createProductWithInitialStock } from "@/lib/inventory/stock";
import { cleanDb, makeWorkspace, type WorkspaceFixture } from "../../../tests/helpers";

let ws: WorkspaceFixture;

beforeEach(async () => {
  await cleanDb();
  ws = await makeWorkspace();
});

async function fixtures() {
  const supplier = await db.supplier.create({
    data: { workspaceId: ws.workspaceId, name: "Acme Supply" },
  });
  const product = await createProductWithInitialStock({
    workspaceId: ws.workspaceId,
    userId: ws.userId,
    name: "Hex Bolts",
    sku: "FAST-001",
    unit: "box",
    lowStockThreshold: 5,
    initialQuantity: 10,
  });
  return { supplier, product };
}

describe("createPurchaseOrder", () => {
  it("creates a draft with per-workspace sequential numbers", async () => {
    const { supplier, product } = await fixtures();

    const first = await createPurchaseOrder({
      workspaceId: ws.workspaceId,
      supplierId: supplier.id,
      items: [{ productId: product.id, quantity: 4, unitCost: 2.5 }],
    });
    const second = await createPurchaseOrder({
      workspaceId: ws.workspaceId,
      items: [{ productId: product.id, quantity: 1 }],
    });

    expect(first.number).toBe("PO-0001");
    expect(first.status).toBe("DRAFT");
    expect(first.items).toHaveLength(1);
    expect(Number(first.items[0].quantity)).toBe(4);
    expect(Number(first.items[0].unitCost)).toBe(2.5);
    expect(second.number).toBe("PO-0002");
    expect(second.supplierId).toBeNull();
  });

  it("rejects an archived product", async () => {
    const { product } = await fixtures();
    await db.product.update({
      where: { id: product.id },
      data: { isActive: false },
    });

    await expect(
      createPurchaseOrder({
        workspaceId: ws.workspaceId,
        items: [{ productId: product.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: "PRODUCT_NOT_ACTIVE" });
  });

  it("cannot reference products from another workspace", async () => {
    const other = await makeWorkspace("Other Biz");
    const foreign = await createProductWithInitialStock({
      workspaceId: other.workspaceId,
      userId: other.userId,
      name: "Foreign",
      sku: "FOR-1",
      unit: "unit",
      lowStockThreshold: 0,
      initialQuantity: 1,
    });

    await expect(
      createPurchaseOrder({
        workspaceId: ws.workspaceId,
        items: [{ productId: foreign.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects an empty order", async () => {
    await expect(
      createPurchaseOrder({ workspaceId: ws.workspaceId, items: [] }),
    ).rejects.toMatchObject({ code: "EMPTY_ORDER" });
  });
});

describe("transitionPurchaseOrder", () => {
  async function draftOrder() {
    const { supplier, product } = await fixtures();
    const order = await createPurchaseOrder({
      workspaceId: ws.workspaceId,
      supplierId: supplier.id,
      items: [{ productId: product.id, quantity: 4 }],
    });
    return { order, product };
  }

  it("moves DRAFT → ORDERED with a timestamp", async () => {
    const { order } = await draftOrder();

    const result = await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "order",
      userId: ws.userId,
    });

    expect(result.status).toBe("ORDERED");
    const fresh = await db.purchaseOrder.findUniqueOrThrow({ where: { id: order.id } });
    expect(fresh.status).toBe("ORDERED");
    expect(fresh.orderedAt).not.toBeNull();
  });

  it("receiving adds stock and writes a RESTOCK movement per line", async () => {
    const { order, product } = await draftOrder();
    await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "order",
      userId: ws.userId,
    });

    const result = await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "receive",
      userId: ws.userId,
    });
    expect(result.status).toBe("RECEIVED");

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(14); // 10 + 4

    const movement = await db.stockMovement.findFirstOrThrow({
      where: { productId: product.id, reason: "RESTOCK" },
    });
    expect(Number(movement.delta)).toBe(4);
    expect(Number(movement.quantityAfter)).toBe(14);
    expect(movement.note).toContain(order.number);
    expect(movement.userId).toBe(ws.userId);
  });

  it("can receive directly from DRAFT", async () => {
    const { order, product } = await draftOrder();

    const result = await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "receive",
      userId: ws.userId,
    });

    expect(result.status).toBe("RECEIVED");
    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(14);
  });

  it("refuses to receive twice — no double stock", async () => {
    const { order, product } = await draftOrder();

    await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "receive",
      userId: ws.userId,
    });

    await expect(
      transitionPurchaseOrder({
        workspaceId: ws.workspaceId,
        purchaseOrderId: order.id,
        action: "receive",
        userId: ws.userId,
      }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(14); // unchanged
  });

  it("lets exactly one of two concurrent receives win", async () => {
    const { order, product } = await draftOrder();

    const receive = () =>
      transitionPurchaseOrder({
        workspaceId: ws.workspaceId,
        purchaseOrderId: order.id,
        action: "receive",
        userId: ws.userId,
      });

    const results = await Promise.allSettled([receive(), receive()]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      code: "INVALID_TRANSITION",
    });

    const fresh = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(Number(fresh.quantity)).toBe(14); // applied exactly once
  });

  it("cancels a draft and blocks later receiving", async () => {
    const { order } = await draftOrder();

    await transitionPurchaseOrder({
      workspaceId: ws.workspaceId,
      purchaseOrderId: order.id,
      action: "cancel",
      userId: ws.userId,
    });

    await expect(
      transitionPurchaseOrder({
        workspaceId: ws.workspaceId,
        purchaseOrderId: order.id,
        action: "receive",
        userId: ws.userId,
      }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("cannot touch orders from another workspace", async () => {
    const { order } = await draftOrder();
    const other = await makeWorkspace("Other Biz");

    await expect(
      transitionPurchaseOrder({
        workspaceId: other.workspaceId,
        purchaseOrderId: order.id,
        action: "receive",
        userId: other.userId,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("OrderError", () => {
  it("is an Error with a code", () => {
    const err = new OrderError("NOT_FOUND", "nope");
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("NOT_FOUND");
    expect(err.name).toBe("OrderError");
  });
});
