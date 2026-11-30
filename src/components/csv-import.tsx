"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Badge, Button, FormError } from "@/components/ui";
import { IMPORT_COLUMNS, IMPORT_EXAMPLE } from "@/lib/validation/product-import";

type PreviewRow = {
  row: number;
  name: string;
  sku: string;
  unit: string;
  initialQuantity: number;
  lowStockThreshold: number;
  supplier?: string;
  warnings: string[];
};
type RowError = { row: number; message: string };
type Preview = { rows: PreviewRow[]; errors: RowError[] };

/** Two-phase CSV import: validate first, then commit in one transaction. */
export function CsvImport() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadPreview(selected: File) {
    setBusy("preview");
    setError(null);
    setPreview(null);

    const fd = new FormData();
    fd.set("file", selected);
    fd.set("mode", "preview");

    const res = await fetch("/api/products/import", { method: "POST", body: fd });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not read that file");
      setBusy(null);
      return;
    }
    setPreview((await res.json()) as Preview);
    setBusy(null);
  }

  async function commit() {
    if (!file) return;
    setBusy("commit");
    setError(null);

    const fd = new FormData();
    fd.set("file", file);
    fd.set("mode", "commit");

    const res = await fetch("/api/products/import", { method: "POST", body: fd });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Import failed");
      setBusy(null);
      return;
    }

    const data = (await res.json()) as { created: number };
    router.push("/products");
    router.refresh();
    // Keep the count visible if navigation is delayed.
    setError(null);
    void data;
  }

  function downloadTemplate() {
    const blob = new Blob([IMPORT_EXAMPLE + "\n"], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stockroom-products-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const canCommit =
    !!preview && preview.rows.length > 0 && preview.errors.length === 0;

  return (
    <div className="space-y-5">
      <FormError message={error} />

      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 text-sm text-zinc-600">
            <p>
              <span className="font-medium text-zinc-800">Required columns:</span>{" "}
              <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs">
                {IMPORT_COLUMNS.join(", ")}
              </code>
            </p>
            <p>
              <span className="font-medium text-zinc-800">Optional:</span> unit,
              initialQuantity, lowStockThreshold, supplier, description — defaults
              apply when omitted. The supplier must already exist to be linked.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={downloadTemplate}>
            Download template
          </Button>
        </div>
        <pre className="mt-3 overflow-x-auto rounded-md bg-white p-3 font-mono text-xs text-zinc-600 ring-1 ring-zinc-200">
          {IMPORT_EXAMPLE}
        </pre>
      </div>

      <div className="flex items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            const selected = e.target.files?.[0] ?? null;
            setFile(selected);
            if (selected) void loadPreview(selected);
          }}
          className="block w-full max-w-md text-sm text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-zinc-700 hover:file:bg-zinc-50"
        />
        {busy === "preview" ? (
          <span className="text-sm text-zinc-500">Validating…</span>
        ) : null}
      </div>

      {preview ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={preview.errors.length ? "danger" : "success"}>
              {preview.rows.length} valid row{preview.rows.length === 1 ? "" : "s"}
            </Badge>
            {preview.errors.length ? (
              <Badge tone="danger">
                {preview.errors.length} error{preview.errors.length === 1 ? "" : "s"}
              </Badge>
            ) : null}
          </div>

          {preview.errors.length ? (
            <ul className="space-y-1 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {preview.errors.map((err, i) => (
                <li key={i}>
                  <span className="font-medium">Row {err.row}:</span> {err.message}
                </li>
              ))}
            </ul>
          ) : null}

          {preview.rows.length ? (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Threshold</th>
                    <th className="px-3 py-2">Supplier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {preview.rows.map((row) => (
                    <tr key={row.row}>
                      <td className="px-3 py-2 text-zinc-400">{row.row}</td>
                      <td className="px-3 py-2 font-medium text-zinc-900">
                        {row.name}
                        {row.warnings.length ? (
                          <span className="ml-2 text-xs font-normal text-amber-600">
                            {row.warnings.join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-zinc-600">
                        {row.sku}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {row.initialQuantity}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {row.lowStockThreshold}
                      </td>
                      <td className="px-3 py-2 text-zinc-600">
                        {row.supplier ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="flex gap-3">
            <Button
              type="button"
              disabled={!canCommit || busy !== null}
              onClick={() => void commit()}
            >
              {busy === "commit"
                ? "Importing…"
                : `Import ${preview.rows.length} product${preview.rows.length === 1 ? "" : "s"}`}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy !== null}
              onClick={() => {
                setPreview(null);
                setFile(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
            >
              Clear
            </Button>
          </div>
          {preview.errors.length ? (
            <p className="text-sm text-zinc-500">
              Fix the errors in your CSV and re-select the file — nothing has been
              imported yet.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
