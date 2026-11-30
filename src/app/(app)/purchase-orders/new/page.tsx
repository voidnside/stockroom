import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { PurchaseOrderForm } from "@/components/purchase-order-form";

export const metadata = { title: "New purchase order" };

export default function NewPurchaseOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          New purchase order
        </h1>
        <p className="text-sm text-zinc-500">
          Draft first — nothing touches stock until you receive it.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 max-w-3xl rounded-lg" />}>
        <NewOrderContent />
      </Suspense>
    </div>
  );
}

async function NewOrderContent() {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const [suppliers, products] = await Promise.all([
    db.supplier.findMany({
      where: { workspaceId: workspace.workspaceId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.product.findMany({
      where: { workspaceId: workspace.workspaceId, isActive: true },
      select: { id: true, name: true, sku: true, unit: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <Card className="max-w-3xl p-6">
      <CardHeader
        title="Order details"
        description="Add the products you want to receive from this supplier"
      />
      <div className="pt-5">
        <PurchaseOrderForm suppliers={suppliers} products={products} />
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        <Link href="/purchase-orders" className="hover:text-zinc-800">
          ← Back to purchase orders
        </Link>
      </p>
    </Card>
  );
}
