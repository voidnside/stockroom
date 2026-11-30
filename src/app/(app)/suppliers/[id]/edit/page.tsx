import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { resolveWorkspace } from "@/lib/workspace";
import { db } from "@/lib/db";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { SupplierForm } from "@/components/supplier-form";

export const metadata = { title: "Edit supplier" };

type PageParams = { params: Promise<{ id: string }> };

export default function EditSupplierPage({ params }: PageParams) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Edit supplier
        </h1>
      </div>
      <Suspense fallback={<Skeleton className="h-96 max-w-2xl rounded-lg" />}>
        <EditSupplierContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditSupplierContent({ params }: PageParams) {
  const user = await getCurrentUser();
  const workspace = await resolveWorkspace(user.id);
  if (!workspace) redirect("/workspaces");

  const { id } = await params;
  const supplier = await db.supplier.findFirst({
    where: { id, workspaceId: workspace.workspaceId },
  });
  if (!supplier) notFound();

  return (
    <Card className="max-w-2xl p-6">
      <CardHeader title={supplier.name} description="Supplier details" />
      <div className="pt-5">
        <SupplierForm
          mode="update"
          supplierId={supplier.id}
          initialValues={{
            name: supplier.name,
            email: supplier.email ?? "",
            phone: supplier.phone ?? "",
            website: supplier.website ?? "",
            notes: supplier.notes ?? "",
          }}
        />
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        <Link href="/suppliers" className="hover:text-zinc-800">
          ← Back to suppliers
        </Link>
      </p>
    </Card>
  );
}
