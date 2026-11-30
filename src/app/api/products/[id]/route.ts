import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { StockError, updateProductMetadata } from "@/lib/inventory/stock";
import { getProduct } from "@/lib/queries/products";
import { updateProductSchema } from "@/lib/validation/product";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const { id } = await ctx.params;

    const product = await getProduct(workspace.workspaceId, id);
    if (!product) throw new ApiError(404, "Product not found");

    return Response.json({ product });
  });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace("product.update");
    const { id } = await ctx.params;

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(updateProductSchema, body);

    try {
      const product = await updateProductMetadata({
        workspaceId: workspace.workspaceId,
        productId: id,
        data: input,
      });
      return Response.json({ product });
    } catch (err) {
      if (err instanceof StockError) {
        throw new ApiError(err.code === "NOT_FOUND" ? 404 : 400, err.message);
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ApiError(409, "A product with this SKU already exists");
      }
      throw err;
    }
  });
}
