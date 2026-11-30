import "server-only";

import Papa from "papaparse";

import { db } from "@/lib/db";
import { createProductInTransaction } from "@/lib/inventory/stock";
import { importRowSchema, type ImportRow } from "@/lib/validation/product-import";

export type PreviewRow = {
  row: number;
  name: string;
  sku: string;
  unit: string;
  initialQuantity: number;
  lowStockThreshold: number;
  supplier?: string;
  description?: string;
  warnings: string[];
};

export type RowError = { row: number; message: string };

export type ImportPreview = {
  rows: PreviewRow[];
  errors: RowError[];
};

const KNOWN_COLUMNS = new Set([
  "name",
  "sku",
  "unit",
  "initialquantity",
  "lowstockthreshold",
  "supplier",
  "description",
]);

const MAX_ROWS = 2000;

/**
 * Parse a product CSV and validate it against the workspace — no writes.
 *
 * Checks per row: schema (types/ranges), duplicate SKU inside the file,
 * and SKU collisions with existing products. Unknown supplier names are a
 * warning, not an error: the row imports without that link.
 */
export async function previewProductImport(
  csvText: string,
  workspaceId: string,
): Promise<ImportPreview> {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  const errors: RowError[] = [];
  const rows: PreviewRow[] = [];

  if (parsed.errors.length > 0) {
    for (const err of parsed.errors.slice(0, 5)) {
      errors.push({
        row: (err.row ?? 0) + 2, // +1 header, +1 to human numbering
        message: err.message,
      });
    }
  }

  // Unknown columns: warn once so typos like "quantty" don't silently vanish.
  const fields = parsed.meta.fields ?? [];
  const unknown = fields.filter((f) => f && !KNOWN_COLUMNS.has(f.toLowerCase()));
  if (unknown.length > 0) {
    errors.push({
      row: 1,
      message: `Unknown column(s): ${unknown.join(", ")}. Expected: name, sku, unit, initialQuantity, lowStockThreshold, supplier, description`,
    });
  }

  if (parsed.data.length > MAX_ROWS) {
    errors.push({ row: 1, message: `Too many rows (max ${MAX_ROWS})` });
    return { rows: [], errors };
  }

  const existingSkus = new Set(
    (
      await db.product.findMany({
        where: { workspaceId },
        select: { sku: true },
      })
    ).map((p) => p.sku),
  );

  const seenInFile = new Map<string, number>(); // sku → first row number

  parsed.data.forEach((raw, index) => {
    const rowNumber = index + 2;
    const cleaned = Object.fromEntries(
      Object.entries(raw)
        .map(([key, value]) => [key.trim(), typeof value === "string" ? value.trim() : value])
        .filter(([, value]) => value !== "" && value != null),
    );

    const result = importRowSchema.safeParse(cleaned);
    if (!result.success) {
      errors.push({
        row: rowNumber,
        message: result.error.issues[0]?.message ?? "Invalid row",
      });
      return;
    }

    const row: ImportRow = result.data;
    const warnings: string[] = [];

    const firstRow = seenInFile.get(row.sku);
    if (firstRow !== undefined) {
      errors.push({
        row: rowNumber,
        message: `Duplicate SKU ${row.sku} (first seen on row ${firstRow})`,
      });
      return;
    }
    seenInFile.set(row.sku, rowNumber);

    if (existingSkus.has(row.sku)) {
      errors.push({ row: rowNumber, message: `SKU ${row.sku} already exists` });
      return;
    }

    rows.push({
      row: rowNumber,
      name: row.name,
      sku: row.sku,
      unit: row.unit,
      initialQuantity: row.initialQuantity,
      lowStockThreshold: row.lowStockThreshold,
      supplier: row.supplier,
      description: row.description,
      warnings,
    });
  });

  // Supplier names that don't match anything are a warning, not an error:
  // the row still imports, just without the supplier link.
  const supplierNames = [
    ...new Set(rows.map((r) => r.supplier).filter((s): s is string => !!s)),
  ];
  if (supplierNames.length > 0) {
    const found = await db.supplier.findMany({
      where: {
        workspaceId,
        name: { in: supplierNames, mode: "insensitive" },
      },
      select: { name: true },
    });
    const foundSet = new Set(found.map((s) => s.name.toLowerCase()));
    for (const row of rows) {
      if (row.supplier && !foundSet.has(row.supplier.toLowerCase())) {
        row.warnings.push(
          `Supplier "${row.supplier}" not found — will import without a supplier`,
        );
      }
    }
  }

  return { rows, errors };
}

/** Write a previewed import in one transaction (all-or-nothing). */
export async function commitProductImport(
  preview: ImportPreview,
  params: { workspaceId: string; userId: string },
): Promise<{ created: number }> {
  if (preview.errors.length > 0) {
    throw new Error("Cannot commit a preview that has errors");
  }

  // Resolve supplier names → ids once (case-insensitive exact match).
  const supplierNames = [
    ...new Set(preview.rows.map((r) => r.supplier).filter((s): s is string => !!s)),
  ];
  const suppliers = supplierNames.length
    ? await db.supplier.findMany({
        where: {
          workspaceId: params.workspaceId,
          name: { in: supplierNames, mode: "insensitive" },
        },
        select: { id: true, name: true },
      })
    : [];
  const supplierIdByName = new Map(
    suppliers.map((s) => [s.name.toLowerCase(), s.id]),
  );

  await db.$transaction(async (tx) => {
    for (const row of preview.rows) {
      await createProductInTransaction(tx, {
        workspaceId: params.workspaceId,
        userId: params.userId,
        supplierId: row.supplier
          ? supplierIdByName.get(row.supplier.toLowerCase())
          : undefined,
        name: row.name,
        sku: row.sku,
        description: row.description,
        unit: row.unit,
        lowStockThreshold: row.lowStockThreshold,
        initialQuantity: row.initialQuantity,
      });
    }
  });

  return { created: preview.rows.length };
}
