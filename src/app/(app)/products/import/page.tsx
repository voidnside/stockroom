import Link from "next/link";
import { Suspense } from "react";

import { Card, CardHeader, Skeleton } from "@/components/ui";
import { CsvImport } from "@/components/csv-import";

export const metadata = { title: "Import products" };

export default function ImportProductsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Import products from CSV
        </h1>
        <p className="text-sm text-zinc-500">
          Nothing is written until the file validates cleanly — every product
          gets an initial stock movement.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 max-w-3xl rounded-lg" />}>
        <Card className="max-w-3xl p-6">
          <CardHeader
            title="Upload a CSV"
            description="Preview first, commit second — one transaction for the whole file"
          />
          <div className="pt-5">
            <CsvImport />
          </div>
          <p className="mt-5 text-sm text-zinc-500">
            <Link href="/products" className="hover:text-zinc-800">
              ← Back to products
            </Link>
          </p>
        </Card>
      </Suspense>
    </div>
  );
}
