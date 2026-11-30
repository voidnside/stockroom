"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, FormError } from "@/components/ui";

type Action = "order" | "receive" | "cancel";

const CONFIRMS: Partial<Record<Action, (lines: number) => string>> = {
  receive: (lines) =>
    `Receive ${lines} line${lines === 1 ? "" : "s"} into stock? This records restock movements and cannot be undone.`,
  cancel: () => "Cancel this purchase order? This cannot be undone.",
};

/** Lifecycle buttons for a purchase order (state-dependent). */
export function OrderActions({
  orderId,
  status,
  lineCount,
}: {
  orderId: string;
  status: "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED";
  lineCount: number;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: Action) {
    const confirmMessage = CONFIRMS[action]?.(lineCount);
    if (confirmMessage && !window.confirm(confirmMessage)) return;

    setPending(action);
    setError(null);

    const res = await fetch(`/api/purchase-orders/${orderId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not update the order");
      setPending(null);
      return;
    }

    setPending(null);
    router.refresh();
  }

  const actions: Array<{ action: Action; label: string; variant: "primary" | "secondary" | "danger" }> = [];
  if (status === "DRAFT") {
    actions.push(
      { action: "order", label: "Mark as ordered", variant: "primary" },
      { action: "cancel", label: "Cancel order", variant: "secondary" },
    );
  } else if (status === "ORDERED") {
    actions.push(
      { action: "receive", label: "Receive into stock", variant: "primary" },
      { action: "cancel", label: "Cancel order", variant: "secondary" },
    );
  }

  if (actions.length === 0) return null;

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        {actions.map((entry) => (
          <Button
            key={entry.action}
            type="button"
            variant={entry.variant}
            disabled={pending !== null}
            onClick={() => run(entry.action)}
          >
            {pending === entry.action
              ? "Working…"
              : entry.action === "receive"
                ? `Receive ${lineCount} line${lineCount === 1 ? "" : "s"}`
                : entry.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
