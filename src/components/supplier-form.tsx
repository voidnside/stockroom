"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Field, FormError, Input, Textarea } from "@/components/ui";

export type SupplierFormValues = {
  name: string;
  email?: string;
  phone?: string;
  website?: string;
  notes?: string;
};

export function SupplierForm({
  mode,
  supplierId,
  initialValues,
}: {
  mode: "create" | "update";
  supplierId?: string;
  initialValues?: SupplierFormValues;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const fd = new FormData(event.currentTarget);
    const payload = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      website: String(fd.get("website") ?? ""),
      notes: String(fd.get("notes") ?? ""),
    };

    const res = await fetch(
      mode === "create" ? "/api/suppliers" : `/api/suppliers/${supplierId}`,
      {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not save the supplier");
      setPending(false);
      return;
    }

    if (mode === "create") {
      (event.target as HTMLFormElement).reset();
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="supplier-name">
          <Input
            id="supplier-name"
            name="name"
            required
            defaultValue={initialValues?.name}
            placeholder="Acme Wholesale"
          />
        </Field>
        <Field label="Email" htmlFor="supplier-email">
          <Input
            id="supplier-email"
            name="email"
            type="email"
            defaultValue={initialValues?.email}
            placeholder="orders@acme.com"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="supplier-phone">
          <Input
            id="supplier-phone"
            name="phone"
            defaultValue={initialValues?.phone}
            placeholder="+1 555 0100"
          />
        </Field>
        <Field label="Website" htmlFor="supplier-website">
          <Input
            id="supplier-website"
            name="website"
            defaultValue={initialValues?.website}
            placeholder="https://acme.com"
          />
        </Field>
      </div>

      <Field label="Notes" htmlFor="supplier-notes">
        <Textarea
          id="supplier-notes"
          name="notes"
          rows={3}
          defaultValue={initialValues?.notes}
          placeholder="Payment terms, lead times, account manager…"
        />
      </Field>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Add supplier" : "Save changes"}
        </Button>
        {mode === "create" ? (
          <Button
            type="button"
            variant="secondary"
            onClick={(e) => {
              (e.currentTarget.form as HTMLFormElement).reset();
            }}
            disabled={pending}
          >
            Clear
          </Button>
        ) : null}
      </div>
    </form>
  );
}
