import type { Role } from "@/generated/prisma/enums";

export type { Role };

/**
 * Actions that gate writes inside a workspace. `STAFF` covers day-to-day
 * inventory work; anything not listed below requires `OWNER`.
 */
export type Action =
  | "product.create"
  | "product.update"
  | "product.archive"
  | "supplier.create"
  | "supplier.update"
  | "stock.adjust"
  | "purchaseorder.manage"
  | "member.manage"
  | "workspace.manage";

const STAFF_ACTIONS: readonly Action[] = [
  "product.create",
  "product.update",
  "supplier.create",
  "supplier.update",
  "stock.adjust",
  "purchaseorder.manage",
];

/** Role check used by every mutating route handler. */
export function can(role: Role, action: Action): boolean {
  if (role === "OWNER") return true;
  return STAFF_ACTIONS.includes(action);
}
