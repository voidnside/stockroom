import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { getProduct } from "@/lib/queries/products";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { ProductForm } from "@/components/product-form";

export const metadata = { title: "Edit product" };

type PageParams = { params: Promise<{ id: string }> };

export default function EditProductPage({ params }: PageParams) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Edit product
        </h1>
        <p className="text-sm text-zinc-500">
          Stock quantity changes go through adjustments, not this form.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 max-w-2xl rounded-lg" />}>
        <EditProductContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditProductContent({ params }: PageParams) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const { id } = await params;
  const product = await getProduct(workspace.workspaceId, id);
  if (!product) notFound();

  const suppliers = await db.supplier.findMany({
    where: { workspaceId: workspace.workspaceId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <Card className="max-w-2xl p-6">
      <CardHeader title={product.name} description={`SKU ${product.sku}`} />
      <div className="pt-5">
        <ProductForm
          mode="update"
          productId={product.id}
          suppliers={suppliers}
          initialValues={{
            name: product.name,
            sku: product.sku,
            unit: product.unit,
            lowStockThreshold: product.lowStockThreshold.toString(),
            description: product.description ?? "",
            supplierId: product.supplierId ?? "",
            isActive: product.isActive,
          }}
        />
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        <Link href={`/products/${product.id}`} className="hover:text-zinc-800">
          ← Back to product
        </Link>
      </p>
    </Card>
  );
}
