import "server-only";

import { db } from "@/lib/db";

export async function listSuppliers(workspaceId: string) {
  const suppliers = await db.supplier.findMany({
    where: { workspaceId },
    include: { _count: { select: { products: true } } },
    orderBy: { name: "asc" },
  });
  return suppliers;
}

export async function listMovements(
  workspaceId: string,
  productId: string,
  take = 50,
) {
  return db.stockMovement.findMany({
    where: { productId, product: { workspaceId } },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      product: { select: { id: true, name: true, unit: true } },
      user: { select: { name: true, email: true } },
    },
  });
}
