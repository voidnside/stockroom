import { describe, expect, it } from "vitest";

import { adjustmentSchema } from "@/lib/validation/adjustment";
import { registerSchema } from "@/lib/validation/auth";
import { productSchema } from "@/lib/validation/product";
import { createPurchaseOrderSchema } from "@/lib/validation/purchase-order";

describe("adjustmentSchema", () => {
  it("accepts a normal change", () => {
    const result = adjustmentSchema.safeParse({
      delta: -3,
      reason: "SALE",
      note: "order 42",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a zero delta", () => {
    const result = adjustmentSchema.safeParse({ delta: 0, reason: "CORRECTION" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("zero");
  });

  it("rejects INITIAL (reserved for product creation)", () => {
    const result = adjustmentSchema.safeParse({ delta: 5, reason: "INITIAL" });
    expect(result.success).toBe(false);
  });

  it("rejects unknown reasons", () => {
    const result = adjustmentSchema.safeParse({ delta: 5, reason: "SHRINK" });
    expect(result.success).toBe(false);
  });

  it("coerces string deltas from forms and drops empty notes", () => {
    const result = adjustmentSchema.safeParse({
      delta: "2.5",
      reason: "RESTOCK",
      note: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.delta).toBe(2.5);
      expect(result.data.note).toBeUndefined();
    }
  });
});

describe("productSchema", () => {
  it("uppercases SKU and applies unit default", () => {
    const result = productSchema.safeParse({
      name: "Drill",
      sku: "tool-001",
      lowStockThreshold: 5,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sku).toBe("TOOL-001");
      expect(result.data.unit).toBe("unit");
    }
  });

  it("rejects a negative threshold", () => {
    const result = productSchema.safeParse({
      name: "Drill",
      sku: "T-1",
      lowStockThreshold: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing name", () => {
    const result = productSchema.safeParse({ name: "", sku: "T-1", lowStockThreshold: 0 });
    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Alex Doe",
    businessName: "Corner Shop",
    email: "alex@example.com",
    password: "password1",
  };

  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects weak passwords", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "alllettersonly" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "12345678" }).success).toBe(false);
  });

  it("rejects invalid emails", () => {
    expect(registerSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
  });
});

describe("createPurchaseOrderSchema", () => {
  const valid = {
    items: [{ productId: "p1", quantity: 4, unitCost: 2.5 }],
  };

  it("accepts a valid order", () => {
    expect(createPurchaseOrderSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an empty items list", () => {
    expect(createPurchaseOrderSchema.safeParse({ items: [] }).success).toBe(false);
  });

  it("rejects zero or negative quantities", () => {
    expect(
      createPurchaseOrderSchema.safeParse({ items: [{ productId: "p1", quantity: 0 }] })
        .success,
    ).toBe(false);
    expect(
      createPurchaseOrderSchema.safeParse({ items: [{ productId: "p1", quantity: -2 }] })
        .success,
    ).toBe(false);
  });

  it("coerces string quantities and drops empty unit cost", () => {
    const result = createPurchaseOrderSchema.safeParse({
      items: [{ productId: "p1", quantity: "3", unitCost: "" }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items[0].quantity).toBe(3);
      expect(result.data.items[0].unitCost).toBeUndefined();
    }
  });
});
