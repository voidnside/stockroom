import { z } from "zod";

export const productSchema = z.object({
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
  description: z
    .string()
    .trim()
    .max(1000, { error: "Description must be 1000 characters or fewer" })
    .optional()
    .transform((v) => (v ? v : undefined)),
  unit: z
    .string()
    .trim()
    .min(1, { error: "Unit is required" })
    .max(16, { error: "Unit must be 16 characters or fewer" })
    .default("unit"),
  supplierId: z
    .string()
    .trim()
    .min(1)
    .optional()
    .transform((v) => (v ? v : undefined)),
  lowStockThreshold: z.coerce
    .number({ error: "Threshold must be a number" })
    .min(0, { error: "Threshold cannot be negative" })
    .max(1_000_000, { error: "Threshold is too large" }),
});

/** Creation-only fields: the opening balance is recorded as an INITIAL movement. */
export const createProductSchema = productSchema.extend({
  initialQuantity: z.coerce
    .number({ error: "Initial quantity must be a number" })
    .min(0, { error: "Initial quantity cannot be negative" })
    .max(1_000_000, { error: "Initial quantity is too large" }),
});

export const updateProductSchema = productSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { error: "No fields to update" },
);

export type ProductInput = z.infer<typeof productSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
