import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getLowStockProductIds } from "@/lib/queries/products";

export async function getDashboardSummary(workspaceId: string) {
  const [totalProducts, outOfStockCount, quantitySum, lowStockIds, recentMovements] =
    await Promise.all([
      db.product.count({ where: { workspaceId, isActive: true } }),
      db.product.count({
        where: { workspaceId, isActive: true, quantity: { lte: 0 } },
      }),
      db.product.aggregate({
        where: { workspaceId, isActive: true },
        _sum: { quantity: true },
      }),
      getLowStockProductIds(workspaceId),
      db.stockMovement.findMany({
        where: { product: { workspaceId } },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          product: { select: { id: true, name: true, unit: true } },
          user: { select: { name: true } },
        },
      }),
    ]);

  const lowStockProducts =
    lowStockIds.length > 0
      ? await db.product.findMany({
          where: { id: { in: lowStockIds } },
          include: { supplier: { select: { name: true } } },
          orderBy: { quantity: "asc" },
        })
      : [];

  return {
    totalProducts,
    outOfStockCount,
    lowStockCount: lowStockIds.length,
    totalUnits: quantitySum._sum.quantity ?? new Prisma.Decimal(0),
    lowStockProducts,
    recentMovements,
  };
}
