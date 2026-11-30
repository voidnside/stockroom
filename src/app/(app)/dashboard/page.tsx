import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { getDashboardSummary } from "@/lib/queries/dashboard";
import { formatQuantity, timeAgo } from "@/lib/format";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from "@/components/ui";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<Skeleton className="h-12 w-56" />}>
        <PageHeading />
      </Suspense>
      <Suspense fallback={<SummarySkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function PageHeading() {
  const user = await getCurrentUser();
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
        Dashboard
      </h1>
      <p className="text-sm text-zinc-500">
        Welcome back{user.name ? `, ${user.name.split(" ")[0]}` : ""}.
      </p>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    </div>
  );
}

async function DashboardContent() {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const summary = await getDashboardSummary(workspace.workspaceId);

  const stats = [
    {
      label: "Active products",
      value: formatQuantity(summary.totalProducts),
      tone: "neutral" as const,
    },
    {
      label: "Low stock",
      value: formatQuantity(summary.lowStockCount),
      tone: summary.lowStockCount > 0 ? ("warning" as const) : ("neutral" as const),
    },
    {
      label: "Out of stock",
      value: formatQuantity(summary.outOfStockCount),
      tone: summary.outOfStockCount > 0 ? ("danger" as const) : ("neutral" as const),
    },
    {
      label: "Units on hand",
      value: formatQuantity(summary.totalUnits),
      tone: "success" as const,
    },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-5">
            <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              {stat.label}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-900">
                {stat.value}
              </span>
              {stat.tone === "warning" ? (
                <Badge tone="warning">needs attention</Badge>
              ) : stat.tone === "danger" ? (
                <Badge tone="danger">urgent</Badge>
              ) : null}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Low stock"
            description="At or below their reorder threshold"
            action={
              <Link
                href="/products?low=1"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                View all
              </Link>
            }
          />
          {summary.lowStockProducts.length === 0 ? (
            <EmptyState
              title="Everything is stocked up"
              description="No products are at or below their low-stock threshold."
            />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {summary.lowStockProducts.slice(0, 6).map((product) => {
                const quantity = Number(product.quantity);
                const out = quantity <= 0;
                return (
                  <li key={product.id}>
                    <Link
                      href={`/products/${product.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-zinc-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-zinc-900">
                          {product.name}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {product.sku}
                          {product.supplier ? ` · ${product.supplier.name}` : ""}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm tabular-nums text-zinc-700">
                          {formatQuantity(product.quantity)} /{" "}
                          {formatQuantity(product.lowStockThreshold)}{" "}
                          {product.unit}
                        </span>
                        <Badge tone={out ? "danger" : "warning"}>
                          {out ? "out" : "low"}
                        </Badge>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            description="Latest stock movements"
            action={
              <Link
                href="/products"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                Products
              </Link>
            }
          />
          {summary.recentMovements.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Stock adjustments will appear here as they are recorded."
            />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {summary.recentMovements.map((movement) => {
                const delta = Number(movement.delta);
                return (
                  <li
                    key={movement.id}
                    className="flex items-center justify-between gap-4 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/products/${movement.productId}`}
                        className="truncate text-sm font-medium text-zinc-900 hover:text-emerald-700"
                      >
                        {movement.product.name}
                      </Link>
                      <div className="text-xs text-zinc-500">
                        {movement.reason.toLowerCase()} ·{" "}
                        {movement.user?.name ?? "unknown"} ·{" "}
                        {timeAgo(movement.createdAt)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        delta > 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {delta > 0 ? "+" : ""}
                      {formatQuantity(delta)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
