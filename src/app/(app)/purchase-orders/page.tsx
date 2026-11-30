import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { formatDate, formatQuantity } from "@/lib/format";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";

export const metadata = { title: "Purchase orders" };

type Tab = "open" | "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED" | "all";

const STATUS_TONE = {
  DRAFT: "neutral",
  ORDERED: "info",
  RECEIVED: "success",
  CANCELLED: "danger",
} as const;

export default function PurchaseOrdersPage({
  searchParams,
}: PageProps<"/purchase-orders">) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Purchase orders
          </h1>
          <p className="text-sm text-zinc-500">
            Order stock from suppliers; receiving writes restock movements.
          </p>
        </div>
        <Link href="/purchase-orders/new">
          <Button type="button">New order</Button>
        </Link>
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrdersContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const params = await searchParams;
  const tab: Tab =
    params.status === "DRAFT" ||
    params.status === "ORDERED" ||
    params.status === "RECEIVED" ||
    params.status === "CANCELLED"
      ? (params.status as Tab)
      : params.status === "all"
        ? "all"
        : "open";

  const orders = await db.purchaseOrder.findMany({
    where: {
      workspaceId: workspace.workspaceId,
      ...(tab === "open"
        ? { status: { in: ["DRAFT", "ORDERED"] } }
        : tab === "all"
          ? {}
          : { status: tab }),
    },
    include: {
      supplier: { select: { name: true } },
      items: { select: { quantity: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const tabs: Array<{ key: string; label: string }> = [
    { key: "open", label: "Open" },
    { key: "RECEIVED", label: "Received" },
    { key: "CANCELLED", label: "Cancelled" },
    { key: "all", label: "All" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg bg-zinc-100 p-1">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={`/purchase-orders?status=${t.key}`}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
        {orders.length === 0 ? (
          <EmptyState
            title="No purchase orders"
            description="Create an order to restock products from a supplier."
            action={
              <Link href="/purchase-orders/new">
                <Button type="button">New order</Button>
              </Link>
            }
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Lines</th>
                <th className="px-4 py-2.5 text-right">Units</th>
                <th className="px-4 py-2.5 text-right">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((order) => {
                const totalUnits = order.items.reduce(
                  (sum, item) => sum + Number(item.quantity),
                  0,
                );
                return (
                  <tr key={order.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/purchase-orders/${order.id}`}
                        className="font-medium text-zinc-900 hover:text-emerald-700"
                      >
                        {order.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {order.supplier?.name ?? (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[order.status]}>
                        {order.status.toLowerCase()}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                      {order.items.length}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                      {formatQuantity(totalUnits)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-zinc-500">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
