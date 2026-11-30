import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { getProduct } from "@/lib/queries/products";
import { formatDateTime, formatQuantity, formatSigned, timeAgo } from "@/lib/format";
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton } from "@/components/ui";
import { AdjustStockForm } from "@/components/adjust-stock-form";

export const metadata = { title: "Product" };

type PageParams = { params: Promise<{ id: string }> };

export default function ProductDetailPage({ params }: PageParams) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params }: PageParams) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const { id } = await params;
  const product = await getProduct(workspace.workspaceId, id);
  if (!product) notFound();

  const quantity = Number(product.quantity);
  const threshold = Number(product.lowStockThreshold);
  const status = !product.isActive
    ? ({ tone: "neutral", label: "Archived" } as const)
    : quantity <= 0
      ? ({ tone: "danger", label: "Out of stock" } as const)
      : quantity <= threshold
        ? ({ tone: "warning", label: "Low stock" } as const)
        : ({ tone: "success", label: "In stock" } as const);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              {product.name}
            </h1>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            <span className="font-mono">{product.sku}</span>
            {product.supplier ? <> · supplied by {product.supplier.name}</> : null}
            {product.description ? <> · {product.description}</> : null}
          </p>
        </div>
        <Link href={`/products/${product.id}/edit`}>
          <Button variant="secondary" type="button">
            Edit product
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Record a stock adjustment"
              description="Every change is stored in the movement history below"
            />
            <div className="p-5">
              <AdjustStockForm
                productId={product.id}
                currentQuantity={formatQuantity(product.quantity)}
                unit={product.unit}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Movement history"
              description="Newest first — history is append-only"
            />
            {product.movements.length === 0 ? (
              <EmptyState
                title="No movements"
                description="Adjustments will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-2.5">When</th>
                      <th className="px-5 py-2.5">Reason</th>
                      <th className="px-5 py-2.5 text-right">Change</th>
                      <th className="px-5 py-2.5 text-right">Balance</th>
                      <th className="px-5 py-2.5">By</th>
                      <th className="px-5 py-2.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {product.movements.map((movement) => {
                      const delta = Number(movement.delta);
                      return (
                        <tr key={movement.id}>
                          <td
                            className="px-5 py-3 text-zinc-600 whitespace-nowrap"
                            title={formatDateTime(movement.createdAt)}
                          >
                            {timeAgo(movement.createdAt)}
                          </td>
                          <td className="px-5 py-3">
                            <Badge
                              tone={
                                movement.reason === "INITIAL"
                                  ? "info"
                                  : movement.reason === "SALE" ||
                                      movement.reason === "DAMAGE"
                                    ? "danger"
                                    : movement.reason === "RESTOCK" ||
                                        movement.reason === "RETURN"
                                      ? "success"
                                      : "neutral"
                              }
                            >
                              {movement.reason.toLowerCase()}
                            </Badge>
                          </td>
                          <td
                            className={`px-5 py-3 text-right font-medium tabular-nums ${
                              delta > 0 ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {formatSigned(movement.delta)}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-zinc-700">
                            {formatQuantity(movement.quantityAfter)}
                          </td>
                          <td className="px-5 py-3 text-zinc-600">
                            {movement.user?.name ?? movement.user?.email ?? "—"}
                          </td>
                          <td className="max-w-40 truncate px-5 py-3 text-zinc-500">
                            {movement.note ?? "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              On hand
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums text-zinc-900">
                {formatQuantity(product.quantity)}
              </span>
              <span className="text-sm text-zinc-500">{product.unit}</span>
            </div>
            <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-zinc-500">Low-stock threshold</span>
                <span className="tabular-nums text-zinc-800">
                  {formatQuantity(product.lowStockThreshold)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-zinc-500">Supplier</span>
                <span className="text-zinc-800">
                  {product.supplier?.name ?? "—"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-zinc-500">Created</span>
                <span className="text-zinc-800">{formatDateTime(product.createdAt)}</span>
              </div>
            </div>
          </Card>

          <p className="text-sm text-zinc-500">
            <Link href="/products" className="hover:text-zinc-800">
              ← Back to products
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
