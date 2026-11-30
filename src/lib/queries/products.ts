import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/**
 * Product ids whose current quantity is at or below their low-stock
 * threshold. Compared column-to-column, so it goes through SQL.
 */
export async function getLowStockProductIds(workspaceId: string): Promise<string[]> {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Product"
    WHERE "workspaceId" = ${workspaceId}
      AND "isActive" = true
      AND "quantity" <= "lowStockThreshold"
  `;
  return rows.map((r) => r.id);
}

export async function listProducts(params: {
  workspaceId: string;
  search?: string;
  lowStockOnly?: boolean;
  includeArchived?: boolean;
}) {
  const { workspaceId, search, lowStockOnly = false, includeArchived = false } = params;

  const where: Prisma.ProductWhereInput = {
    workspaceId,
    ...(includeArchived ? {} : { isActive: true }),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { sku: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  if (lowStockOnly) {
    const lowIds = await getLowStockProductIds(workspaceId);
    if (lowIds.length === 0) return [];
    where.id = { in: lowIds };
  }

  return db.product.findMany({
    where,
    include: { supplier: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
}

export async function getProduct(workspaceId: string, productId: string) {
  return db.product.findFirst({
    where: { id: productId, workspaceId },
    include: {
      supplier: true,
      movements: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });
}
