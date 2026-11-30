import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { listSuppliers } from "@/lib/queries/suppliers";
import { timeAgo } from "@/lib/format";
import { Card, CardHeader, EmptyState, Skeleton } from "@/components/ui";
import { SupplierForm } from "@/components/supplier-form";

export const metadata = { title: "Suppliers" };

export default function SuppliersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Suppliers
        </h1>
        <p className="text-sm text-zinc-500">
          Who you buy from — link products to a supplier for context.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <SuppliersContent />
      </Suspense>
    </div>
  );
}

async function SuppliersContent() {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const suppliers = await listSuppliers(workspace.workspaceId);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card>
          <CardHeader
            title="All suppliers"
            description={`${suppliers.length} in this workspace`}
          />
          {suppliers.length === 0 ? (
            <EmptyState
              title="No suppliers yet"
              description="Add the first one using the form."
            />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {suppliers.map((supplier) => (
                <li
                  key={supplier.id}
                  className="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-900">
                        {supplier.name}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {supplier._count.products} product
                        {supplier._count.products === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500">
                      {supplier.email ?? supplier.phone ?? supplier.website ?? "No contact details"}
                      {supplier.notes ? ` · ${supplier.notes}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-zinc-400">
                      {timeAgo(supplier.updatedAt)}
                    </span>
                    <Link
                      href={`/suppliers/${supplier.id}/edit`}
                      className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Edit
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div>
        <Card className="p-6">
          <CardHeader
            title="Add a supplier"
            description="Only name is required"
          />
          <div className="pt-5">
            <SupplierForm mode="create" />
          </div>
        </Card>
      </div>
    </div>
  );
}
