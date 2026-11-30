import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { listProducts } from "@/lib/queries/products";
import { formatQuantity, timeAgo } from "@/lib/format";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";

export const metadata = { title: "Products" };

type Filter = "all" | "low" | "archived";

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Products
          </h1>
          <p className="text-sm text-zinc-500">
            Everything in this workspace&apos;s catalog.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/products/import">
            <Button type="button" variant="secondary">
              Import CSV
            </Button>
          </Link>
          <Link href="/products/new">
            <Button type="button">New product</Button>
          </Link>
        </div>
      </div>

      <Suspense fallback={<ProductsSkeleton />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function ProductsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}

async function ProductsContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const filter: Filter = params.low ? "low" : params.archived ? "archived" : "all";

  const products = await listProducts({
    workspaceId: workspace.workspaceId,
    search: query || undefined,
    lowStockOnly: filter === "low",
    includeArchived: filter === "archived",
  });

  const tabs: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "All" },
    { key: "low", label: "Low stock" },
    { key: "archived", label: "Archived" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-zinc-100 p-1">
          {tabs.map((tab) => {
            const href = `/products${tab.key === "all" ? "" : tab.key === "low" ? "?low=1" : "?archived=1"}${
              query ? `${tab.key === "all" ? "?" : "&"}q=${encodeURIComponent(query)}` : ""
            }`;
            const active = filter === tab.key;
            return (
              <Link
                key={tab.key}
                href={href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        <form action="/products" method="get" className="flex gap-2">
          {filter === "low" ? <input type="hidden" name="low" value="1" /> : null}
          {filter === "archived" ? (
            <input type="hidden" name="archived" value="1" />
          ) : null}
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search name or SKU…"
            className="w-56 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <Button type="submit" variant="secondary" className="py-1.5">
            Search
          </Button>
        </form>
      </div>

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
        {products.length === 0 ? (
          <EmptyState
            title={query ? "No matches" : filter === "low" ? "Nothing is low" : "No products yet"}
            description={
              query
                ? "Try a different name or SKU."
                : filter === "low"
                  ? "Every active product is above its threshold."
                  : "Add your first product to start tracking stock."
            }
            action={
              filter === "all" && !query ? (
                <Link href="/products/new">
                  <Button type="button">New product</Button>
                </Link>
              ) : null
            }
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5 text-right">On hand</th>
                <th className="px-4 py-2.5 text-right">Threshold</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {products.map((product) => {
                const quantity = Number(product.quantity);
                const threshold = Number(product.lowStockThreshold);
                const status = !product.isActive
                  ? { tone: "neutral" as const, label: "Archived" }
                  : quantity <= 0
                    ? { tone: "danger" as const, label: "Out" }
                    : quantity <= threshold
                      ? { tone: "warning" as const, label: "Low" }
                      : { tone: "success" as const, label: "In stock" };

                return (
                  <tr key={product.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/products/${product.id}`}
                        className="block"
                      >
                        <span
                          className={`font-medium ${
                            product.isActive ? "text-zinc-900" : "text-zinc-400"
                          }`}
                        >
                          {product.name}
                        </span>
                        <span className="ml-2 text-xs text-zinc-500">{product.sku}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {product.supplier?.name ?? <span className="text-zinc-400">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-zinc-900">
                      {formatQuantity(product.quantity)}{" "}
                      <span className="font-normal text-zinc-400">{product.unit}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-500">
                      {formatQuantity(product.lowStockThreshold)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-zinc-500">
                      {timeAgo(product.updatedAt)}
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
