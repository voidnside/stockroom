import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { ProductForm } from "@/components/product-form";

export const metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          New product
        </h1>
        <p className="text-sm text-zinc-500">
          The opening quantity is recorded as an initial stock movement.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 max-w-2xl rounded-lg" />}>
        <NewProductContent />
      </Suspense>
    </div>
  );
}

async function NewProductContent() {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const suppliers = await db.supplier.findMany({
    where: { workspaceId: workspace.workspaceId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <Card className="max-w-2xl p-6">
      <CardHeader
        title="Product details"
        description="Name and SKU are required; everything else can be edited later."
      />
      <div className="pt-5">
        <ProductForm mode="create" suppliers={suppliers} />
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        <Link href="/products" className="hover:text-zinc-800">
          ← Back to products
        </Link>
      </p>
    </Card>
  );
}
