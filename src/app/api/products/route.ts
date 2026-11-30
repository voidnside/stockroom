import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { createProductWithInitialStock } from "@/lib/inventory/stock";
import { listProducts } from "@/lib/queries/products";
import { createProductSchema } from "@/lib/validation/product";

export async function GET(req: NextRequest) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();

    const { searchParams } = req.nextUrl;
    const products = await listProducts({
      workspaceId: workspace.workspaceId,
      search: searchParams.get("search") ?? undefined,
      lowStockOnly: searchParams.get("lowStock") === "true",
      includeArchived: searchParams.get("includeArchived") === "true",
    });

    return Response.json({ products });
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { userId, workspace } = await requireWorkspace("product.create");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(createProductSchema, body);

    try {
      const product = await createProductWithInitialStock({
        workspaceId: workspace.workspaceId,
        userId,
        supplierId: input.supplierId,
        name: input.name,
        sku: input.sku,
        description: input.description,
        unit: input.unit,
        lowStockThreshold: input.lowStockThreshold,
        initialQuantity: input.initialQuantity,
      });
      return Response.json({ product }, { status: 201 });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ApiError(409, "A product with this SKU already exists");
      }
      throw err;
    }
  });
}
