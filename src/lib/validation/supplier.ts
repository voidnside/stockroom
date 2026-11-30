import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Must be ${max} characters or fewer` })
    .optional()
    .transform((v) => (v ? v : undefined));

export const supplierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Name is required" })
    .max(120, { error: "Name must be 120 characters or fewer" }),
  email: z
    .union([z.email({ error: "Enter a valid email" }), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)),
  phone: optionalText(40),
  website: optionalText(200),
  notes: optionalText(2000),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
