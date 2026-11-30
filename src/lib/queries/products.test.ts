import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { createProductWithInitialStock } from "@/lib/inventory/stock";
import { getLowStockProductIds, listProducts } from "@/lib/queries/products";
import { cleanDb, makeWorkspace, type WorkspaceFixture } from "../../../tests/helpers";

let ws: WorkspaceFixture;

beforeEach(async () => {
  await cleanDb();
  ws = await makeWorkspace();
});

async function seedProducts() {
  const make = (data: {
    name: string;
    sku: string;
    initialQuantity: number;
    lowStockThreshold: number;
    isActive?: boolean;
  }) =>
    createProductWithInitialStock({
      workspaceId: ws.workspaceId,
      userId: ws.userId,
      unit: "unit",
      ...data,
    });

  const healthy = await make({
    name: "Cordless Drill",
    sku: "TOOL-001",
    initialQuantity: 20,
    lowStockThreshold: 5,
  });
  const low = await make({
    name: "Wood Glue",
    sku: "GLUE-500",
    initialQuantity: 3,
    lowStockThreshold: 10,
  });
  const out = await make({
    name: "Tape Measure",
    sku: "TOOL-0142",
    initialQuantity: 0,
    lowStockThreshold: 6,
  });
  const archived = await make({
    name: "Old Glue",
    sku: "GLUE-OLD",
    initialQuantity: 1,
    lowStockThreshold: 100,
  });
  // Archiving is a metadata update, not a creation input.
  await db.product.update({
    where: { id: archived.id },
    data: { isActive: false },
  });
  return { healthy, low, out, archived };
}

describe("getLowStockProductIds", () => {
  it("finds active products at or below their threshold", async () => {
    const { low, out, healthy, archived } = await seedProducts();

    const ids = await getLowStockProductIds(ws.workspaceId);

    expect(ids).toContain(low.id);
    expect(ids).toContain(out.id);
    expect(ids).not.toContain(healthy.id);
    expect(ids).not.toContain(archived.id); // archived never alerts
  });

  it("returns nothing for an empty workspace", async () => {
    expect(await getLowStockProductIds(ws.workspaceId)).toEqual([]);
  });

  it("does not leak products from other workspaces", async () => {
    const other = await makeWorkspace("Other Biz");
    await createProductWithInitialStock({
      workspaceId: other.workspaceId,
      userId: other.userId,
      name: "Other low",
      sku: "OTH-1",
      unit: "unit",
      lowStockThreshold: 100,
      initialQuantity: 0,
    });

    expect(await getLowStockProductIds(ws.workspaceId)).toEqual([]);
  });
});

describe("listProducts", () => {
  it("searches name and SKU case-insensitively", async () => {
    await seedProducts();

    const byName = await listProducts({
      workspaceId: ws.workspaceId,
      search: "cordless",
    });
    expect(byName.map((p) => p.sku)).toEqual(["TOOL-001"]);

    const bySku = await listProducts({
      workspaceId: ws.workspaceId,
      search: "glue-500",
    });
    expect(bySku.map((p) => p.sku)).toEqual(["GLUE-500"]);
  });

  it("hides archived products by default and includes them on request", async () => {
    await seedProducts();

    const active = await listProducts({ workspaceId: ws.workspaceId });
    expect(active.map((p) => p.sku).sort()).toEqual([
      "GLUE-500",
      "TOOL-001",
      "TOOL-0142",
    ]);

    const withArchived = await listProducts({
      workspaceId: ws.workspaceId,
      includeArchived: true,
    });
    expect(withArchived.map((p) => p.sku)).toContain("GLUE-OLD");
  });

  it("combines low-stock filter with search", async () => {
    await seedProducts();

    const lowOnly = await listProducts({
      workspaceId: ws.workspaceId,
      lowStockOnly: true,
    });
    expect(lowOnly.map((p) => p.sku).sort()).toEqual(["GLUE-500", "TOOL-0142"]);

    const lowGlue = await listProducts({
      workspaceId: ws.workspaceId,
      lowStockOnly: true,
      search: "glue",
    });
    expect(lowGlue.map((p) => p.sku)).toEqual(["GLUE-500"]);
  });

  it("scopes results to the workspace", async () => {
    await seedProducts();
    const other = await makeWorkspace("Other Biz");
    await createProductWithInitialStock({
      workspaceId: other.workspaceId,
      userId: other.userId,
      name: "Other product",
      sku: "OTH-1",
      unit: "unit",
      lowStockThreshold: 0,
      initialQuantity: 5,
    });

    const mine = await listProducts({ workspaceId: ws.workspaceId });
    expect(mine.some((p) => p.sku === "OTH-1")).toBe(false);
    expect(mine).toHaveLength(3);
  });
});

describe("db sanity", () => {
  it("runs against the test database only", () => {
    expect(process.env.DATABASE_URL).toContain("stockroom_test");
  });
});
