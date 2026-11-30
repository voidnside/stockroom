import { z } from "zod";

export const workspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters" })
    .max(80, { error: "Name must be 80 characters or fewer" }),
});

export const memberSchema = z.object({
  email: z.email({ error: "Enter a valid email" }),
  role: z.enum(["OWNER", "STAFF"], { error: "Choose a role" }),
});

export type WorkspaceInput = z.infer<typeof workspaceSchema>;
export type MemberInput = z.infer<typeof memberSchema>;
