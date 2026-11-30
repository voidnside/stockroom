"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Field, FormError, Input, Select } from "@/components/ui";

type ProductOption = { id: string; name: string; sku: string; unit: string };

type Line = { productId: string; quantity: string; unitCost: string };

const EMPTY_LINE: Line = { productId: "", quantity: "1", unitCost: "" };

/** Create a draft purchase order with dynamic line items. */
export function PurchaseOrderForm({
  suppliers,
  products,
}: {
  suppliers: Array<{ id: string; name: string }>;
  products: ProductOption[];
}) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([{ ...EMPTY_LINE }]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const fd = new FormData(event.currentTarget);
    const payload = {
      supplierId: String(fd.get("supplierId") ?? ""),
      notes: String(fd.get("notes") ?? ""),
      items: lines
        .filter((line) => line.productId)
        .map((line) => ({
          productId: line.productId,
          quantity: Number(line.quantity),
          unitCost: line.unitCost ? Number(line.unitCost) : null,
        })),
    };

    if (payload.items.length === 0) {
      setError("Add at least one line item");
      setPending(false);
      return;
    }

    const res = await fetch("/api/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not create the order");
      setPending(false);
      return;
    }

    const data = (await res.json()) as { order: { id: string } };
    router.push(`/purchase-orders/${data.order.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <FormError message={error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Supplier" htmlFor="supplierId">
          <Select id="supplierId" name="supplierId" defaultValue="">
            <option value="">No supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Notes" htmlFor="notes" hint="optional">
          <Input id="notes" name="notes" placeholder="Delivery instructions, ref…" />
        </Field>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-zinc-700">Line items</span>
          <Button
            type="button"
            variant="secondary"
            className="py-1.5"
            onClick={() => setLines((prev) => [...prev, { ...EMPTY_LINE }])}
          >
            + Add line
          </Button>
        </div>

        {lines.map((line, index) => (
          <div
            key={index}
            className="grid gap-3 rounded-md border border-zinc-200 bg-zinc-50/60 p-3 sm:grid-cols-[1fr_7rem_7rem_2.5rem]"
          >
            <Select
              aria-label="Product"
              value={line.productId}
              onChange={(e) => updateLine(index, { productId: e.target.value })}
            >
              <option value="">Choose a product…</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </Select>
            <Input
              aria-label="Quantity"
              type="number"
              min="0.001"
              step="any"
              value={line.quantity}
              onChange={(e) => updateLine(index, { quantity: e.target.value })}
              placeholder="Qty"
            />
            <Input
              aria-label="Unit cost"
              type="number"
              min="0"
              step="0.01"
              value={line.unitCost}
              onChange={(e) => updateLine(index, { unitCost: e.target.value })}
              placeholder="Cost"
            />
            <button
              type="button"
              aria-label="Remove line"
              disabled={lines.length === 1}
              onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
              className="flex h-9 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create draft order"}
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
