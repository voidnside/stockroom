import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui";
import { OrderActions } from "@/components/order-actions";

export const metadata = { title: "Purchase order" };

type PageParams = { params: Promise<{ id: string }> };

const STATUS_TONE = {
  DRAFT: "neutral",
  ORDERED: "info",
  RECEIVED: "success",
  CANCELLED: "danger",
} as const;

export default function PurchaseOrderDetailPage({ params }: PageParams) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <OrderContent params={params} />
      </Suspense>
    </div>
  );
}

async function OrderContent({ params }: PageParams) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const { id } = await params;
  const order = await db.purchaseOrder.findFirst({
    where: { id, workspaceId: workspace.workspaceId },
    include: {
      supplier: true,
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
        },
      },
    },
  });
  if (!order) notFound();

  const totalCost = order.items.reduce((sum, item) => {
    if (!item.unitCost) return sum;
    return sum + Number(item.quantity) * Number(item.unitCost);
  }, 0);
  const hasCosts = order.items.some((item) => item.unitCost != null);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              {order.number}
            </h1>
            <Badge tone={STATUS_TONE[order.status]}>
              {order.status.toLowerCase()}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            {order.supplier ? <>Supplier: {order.supplier.name} · </> : null}
            Created {formatDateTime(order.createdAt)}
            {order.orderedAt ? <> · ordered {formatDateTime(order.orderedAt)}</> : null}
            {order.receivedAt ? (
              <> · received {formatDateTime(order.receivedAt)}</>
            ) : null}
          </p>
          {order.notes ? (
            <p className="mt-1 text-sm text-zinc-600">{order.notes}</p>
          ) : null}
        </div>
        <OrderActions
          orderId={order.id}
          status={order.status}
          lineCount={order.items.length}
        />
      </div>

      <Card>
        <CardHeader
          title="Line items"
          description={
            order.status === "RECEIVED"
              ? "Received — restock movements recorded for every line"
              : "Receiving these lines adds them to stock"
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-2.5">Product</th>
                <th className="px-5 py-2.5 text-right">Quantity</th>
                <th className="px-5 py-2.5 text-right">Unit cost</th>
                <th className="px-5 py-2.5 text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3">
                    <Link
                      href={`/products/${item.product.id}`}
                      className="font-medium text-zinc-900 hover:text-emerald-700"
                    >
                      {item.product.name}
                    </Link>
                    <span className="ml-2 text-xs text-zinc-500">
                      {item.product.sku}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-zinc-800">
                    {formatQuantity(item.quantity)}{" "}
                    <span className="text-zinc-400">{item.product.unit}</span>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-zinc-600">
                    {item.unitCost ? Number(item.unitCost).toFixed(2) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-zinc-800">
                    {item.unitCost
                      ? (Number(item.quantity) * Number(item.unitCost)).toFixed(2)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            {hasCosts ? (
              <tfoot>
                <tr className="border-t border-zinc-200 bg-zinc-50">
                  <td colSpan={3} className="px-5 py-3 text-right text-sm font-medium text-zinc-600">
                    Estimated total
                  </td>
                  <td className="px-5 py-3 text-right text-sm font-semibold tabular-nums text-zinc-900">
                    {totalCost.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Card>

      <p className="text-sm text-zinc-500">
        <Link href="/purchase-orders" className="hover:text-zinc-800">
          ← Back to purchase orders
        </Link>
      </p>
    </>
  );
}
