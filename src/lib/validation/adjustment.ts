import { z } from "zod";

/**
 * Stock adjustments. `INITIAL` is reserved for product creation and is
 * deliberately not accepted here — opening balances only happen once,
 * inside the create-product transaction.
 */
export const adjustmentSchema = z.object({
  delta: z.coerce
    .number({ error: "Quantity must be a number" })
    .refine((v) => v !== 0, { error: "Quantity change cannot be zero" })
    .refine((v) => Math.abs(v) <= 1_000_000, { error: "Quantity change is too large" }),
  reason: z.enum(["RESTOCK", "SALE", "DAMAGE", "CORRECTION", "RETURN"], {
    error: "Choose a reason",
  }),
  note: z
    .string()
    .trim()
    .max(500, { error: "Note must be 500 characters or fewer" })
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
