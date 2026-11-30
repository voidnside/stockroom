"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Field, FormError, Input, Select, Textarea } from "@/components/ui";

const REASONS = [
  { value: "RESTOCK", label: "Restock (received)" },
  { value: "SALE", label: "Sale / shipped" },
  { value: "DAMAGE", label: "Damage / write-off" },
  { value: "RETURN", label: "Customer return" },
  { value: "CORRECTION", label: "Correction" },
] as const;

/** Record a stock adjustment against a product. */
export function AdjustStockForm({
  productId,
  currentQuantity,
  unit,
}: {
  productId: string;
  currentQuantity: string;
  unit: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(null);

    const fd = new FormData(event.currentTarget);
    const payload = {
      delta: Number(fd.get("delta") ?? 0),
      reason: String(fd.get("reason") ?? ""),
      note: String(fd.get("note") ?? ""),
    };

    const res = await fetch(`/api/products/${productId}/adjustments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not record the adjustment");
      setPending(false);
      return;
    }

    const data = (await res.json()) as { quantityAfter: string };
    setSuccess(`New balance: ${Number(data.quantityAfter)} ${unit}`);
    setPending(false);
    (event.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={error} />
      {success ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {success}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Change"
          htmlFor="delta"
          hint="use a negative number to remove stock"
        >
          <Input
            id="delta"
            name="delta"
            type="number"
            step="any"
            required
            placeholder={`e.g. 10 or -3`}
          />
        </Field>
        <Field label="Reason" htmlFor="reason">
          <Select id="reason" name="reason" required defaultValue="RESTOCK">
            {REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Note" htmlFor="note" hint="optional">
        <Textarea
          id="note"
          name="note"
          rows={2}
          placeholder="PO number, who took it, reason details…"
        />
      </Field>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Recording…" : "Record adjustment"}
        </Button>
        <span className="text-xs text-zinc-500">
          Current: {currentQuantity} {unit}
        </span>
      </div>
    </form>
  );
}
