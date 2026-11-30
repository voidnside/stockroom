import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Must be ${max} characters or fewer` })
    .optional()
    .transform((v) => (v ? v : undefined));

export const createPurchaseOrderSchema = z.object({
  supplierId: z
    .string()
    .trim()
    .min(1)
    .optional()
    .transform((v) => (v ? v : undefined)),
  notes: optionalText(500),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, { error: "Choose a product" }),
        quantity: z.coerce
          .number({ error: "Quantity must be a number" })
          .positive({ error: "Quantity must be greater than zero" })
          .max(1_000_000, { error: "Quantity is too large" }),
        // Empty string must mean "no cost", not Number("") === 0.
        unitCost: z.preprocess(
          (value) => (value === "" || value == null ? undefined : value),
          z.coerce
            .number({ error: "Unit cost must be a number" })
            .min(0, { error: "Unit cost cannot be negative" })
            .max(1_000_000, { error: "Unit cost is too large" })
            .optional(),
        ),
      }),
    )
    .min(1, { error: "Add at least one line item" })
    .max(100, { error: "A maximum of 100 lines is allowed" }),
});

export const transitionPurchaseOrderSchema = z.object({
  action: z.enum(["order", "receive", "cancel"], {
    error: "Unknown action",
  }),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type TransitionAction = z.infer<typeof transitionPurchaseOrderSchema>["action"];
