import { db } from "@/lib/db";

/**
 * Hard guard: tests mutate data. If DATABASE_URL is not the test database,
 * fail before touching anything — this has saved the seed data once.
 */
const url = process.env.DATABASE_URL ?? "";
if (!url.includes("stockroom_test")) {
  throw new Error(
    `Refusing to run tests against a non-test database (${url.split("@")[1] ?? "unset"}). ` +
      "Expected DATABASE_URL to contain 'stockroom_test'.",
  );
}

/** Truncate every table (children first). Runs between tests. */
export async function cleanDb(): Promise<void> {
  await db.stockMovement.deleteMany();
  await db.purchaseOrderItem.deleteMany();
  await db.purchaseOrder.deleteMany();
  await db.product.deleteMany();
  await db.supplier.deleteMany();
  await db.membership.deleteMany();
  await db.workspace.deleteMany();
  await db.user.deleteMany();
}

export type WorkspaceFixture = {
  userId: string;
  workspaceId: string;
};

/** A user who owns an empty workspace. */
export async function makeWorkspace(name = "Test Co"): Promise<WorkspaceFixture> {
  const user = await db.user.create({
    data: {
      name: "Test User",
      email: `user-${crypto.randomUUID()}@test.local`,
      passwordHash: "not-a-real-hash",
    },
  });

  const workspace = await db.workspace.create({
    data: {
      name,
      memberships: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  return { userId: user.id, workspaceId: workspace.id };
}
