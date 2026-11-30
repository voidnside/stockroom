"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Field, FormError, Input, Select, Textarea } from "@/components/ui";

type SupplierOption = { id: string; name: string };

export type ProductFormValues = {
  name: string;
  sku: string;
  unit: string;
  lowStockThreshold: string;
  description?: string;
  supplierId?: string;
  isActive?: boolean;
};

/**
 * Create/update product form. Posts JSON to the products API and then
 * refreshes the router so server-rendered pages pick up the new data.
 */
export function ProductForm({
  mode,
  productId,
  initialValues,
  suppliers,
}: {
  mode: "create" | "update";
  productId?: string;
  initialValues?: ProductFormValues;
  suppliers: SupplierOption[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const fd = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      name: String(fd.get("name") ?? ""),
      sku: String(fd.get("sku") ?? ""),
      unit: String(fd.get("unit") ?? "unit"),
      description: String(fd.get("description") ?? ""),
      supplierId: String(fd.get("supplierId") ?? ""),
      lowStockThreshold: Number(fd.get("lowStockThreshold") ?? 0),
    };

    if (mode === "create") {
      payload.initialQuantity = Number(fd.get("initialQuantity") ?? 0);
    } else {
      payload.isActive = fd.get("isActive") === "on";
    }

    const res = await fetch(
      mode === "create" ? "/api/products" : `/api/products/${productId}`,
      {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not save the product");
      setPending(false);
      return;
    }

    if (mode === "create") {
      const data = (await res.json()) as { product: { id: string } };
      router.push(`/products/${data.product.id}`);
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name">
          <Input
            id="name"
            name="name"
            required
            defaultValue={initialValues?.name}
            placeholder="Cordless drill 18V"
          />
        </Field>
        <Field label="SKU" htmlFor="sku" hint="unique in this workspace">
          <Input
            id="sku"
            name="sku"
            required
            defaultValue={initialValues?.sku}
            placeholder="TOOL-001"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Unit" htmlFor="unit" hint="kg, box, unit…">
          <Input
            id="unit"
            name="unit"
            required
            defaultValue={initialValues?.unit ?? "unit"}
          />
        </Field>
        <Field
          label="Low-stock threshold"
          htmlFor="lowStockThreshold"
          hint="alert at or below"
        >
          <Input
            id="lowStockThreshold"
            name="lowStockThreshold"
            type="number"
            min={0}
            step="any"
            required
            defaultValue={initialValues?.lowStockThreshold ?? "0"}
          />
        </Field>
        {mode === "create" ? (
          <Field label="Opening quantity" htmlFor="initialQuantity">
            <Input
              id="initialQuantity"
              name="initialQuantity"
              type="number"
              min={0}
              step="any"
              required
              defaultValue="0"
            />
          </Field>
        ) : null}
      </div>

      <Field label="Supplier" htmlFor="supplierId">
        <Select id="supplierId" name="supplierId" defaultValue={initialValues?.supplierId ?? ""}>
          <option value="">No supplier</option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Description" htmlFor="description">
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={initialValues?.description}
          placeholder="Optional notes, location, …"
        />
      </Field>

      {mode === "update" ? (
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={initialValues?.isActive ?? true}
            className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
          />
          Active (unchecked archives the product)
        </label>
      ) : null}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Create product" : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
