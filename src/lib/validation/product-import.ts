import { z } from "zod";

/**
 * One row of a product CSV import. Column names are matched
 * case-insensitively; optional columns fall back to defaults.
 */
export const importRowSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Name is required" })
    .max(120, { error: "Name must be 120 characters or fewer" }),
  sku: z
    .string()
    .trim()
    .min(1, { error: "SKU is required" })
    .max(64, { error: "SKU must be 64 characters or fewer" })
    .transform((v) => v.toUpperCase()),
  unit: z
    .string()
    .trim()
    .min(1, { error: "Unit cannot be empty" })
    .max(16, { error: "Unit must be 16 characters or fewer" })
    .default("unit"),
  initialQuantity: z.coerce
    .number({ error: "Initial quantity must be a number" })
    .min(0, { error: "Initial quantity cannot be negative" })
    .max(1_000_000, { error: "Initial quantity is too large" })
    .default(0),
  lowStockThreshold: z.coerce
    .number({ error: "Threshold must be a number" })
    .min(0, { error: "Threshold cannot be negative" })
    .max(1_000_000, { error: "Threshold is too large" })
    .default(0),
  supplier: z
    .string()
    .trim()
    .max(120, { error: "Supplier must be 120 characters or fewer" })
    .optional()
    .transform((v) => (v ? v : undefined)),
  description: z
    .string()
    .trim()
    .max(1000, { error: "Description must be 1000 characters or fewer" })
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type ImportRow = z.infer<typeof importRowSchema>;

/** CSV column order shown to users in the import instructions. */
export const IMPORT_COLUMNS = [
  "name",
  "sku",
  "unit",
  "initialQuantity",
  "lowStockThreshold",
  "supplier",
  "description",
] as const;

export const IMPORT_EXAMPLE = [
  "name,sku,unit,initialQuantity,lowStockThreshold,supplier",
  "Cordless Drill 18V,TOOL-001,unit,24,5,Toolcraft Distribution",
  "Bulk Screws (loose),FAST-KG01,kg,22.5,5,",
].join("\n");
