import { z } from "zod";

export const loginSchema = z.object({
  email: z.email({ error: "Enter a valid email" }),
  password: z.string().min(1, { error: "Password is required" }),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters" })
    .max(80, { error: "Name must be 80 characters or fewer" }),
  businessName: z
    .string()
    .trim()
    .min(2, { error: "Business name must be at least 2 characters" })
    .max(80, { error: "Business name must be 80 characters or fewer" }),
  email: z.email({ error: "Enter a valid email" }),
  password: z
    .string()
    .min(8, { error: "Be at least 8 characters long" })
    .regex(/[a-zA-Z]/, { error: "Contain at least one letter" })
    .regex(/[0-9]/, { error: "Contain at least one number" }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
