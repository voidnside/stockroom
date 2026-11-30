import { describe, expect, it } from "vitest";

import { can, type Action } from "@/lib/permissions";

const ALL_ACTIONS: Action[] = [
  "product.create",
  "product.update",
  "product.archive",
  "supplier.create",
  "supplier.update",
  "stock.adjust",
  "purchaseorder.manage",
  "member.manage",
  "workspace.manage",
];

describe("permissions", () => {
  it("allows every action for OWNER", () => {
    for (const action of ALL_ACTIONS) {
      expect(can("OWNER", action), action).toBe(true);
    }
  });

  it("allows day-to-day inventory work for STAFF", () => {
    const staffAllowed: Action[] = [
      "product.create",
      "product.update",
      "supplier.create",
      "supplier.update",
      "stock.adjust",
      "purchaseorder.manage",
    ];
    for (const action of staffAllowed) {
      expect(can("STAFF", action), action).toBe(true);
    }
  });

  it("keeps administrative and destructive actions OWNER-only", () => {
    const ownerOnly: Action[] = ["product.archive", "member.manage", "workspace.manage"];
    for (const action of ownerOnly) {
      expect(can("STAFF", action), action).toBe(false);
    }
  });
});
