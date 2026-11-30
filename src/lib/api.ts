import "server-only";

import type { z } from "zod";
import { connection } from "next/server";

import { getOptionalUser } from "@/lib/auth";
import { can, type Action } from "@/lib/permissions";
import { resolveWorkspace, type WorkspaceContext } from "@/lib/workspace";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

/** Parse a request body with Zod, turning the first issue into a 400. */
export function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid input";
    throw new ApiError(400, message);
  }
  return result.data;
}

export type RequesterContext = {
  userId: string;
  workspace: WorkspaceContext;
};

/**
 * Guard for API route handlers: authenticates the caller, resolves their
 * active workspace, and optionally enforces a role-gated action.
 * Throws `ApiError`; handlers catch it and turn it into a JSON response.
 */
export async function requireWorkspace(action?: Action): Promise<RequesterContext> {
  const user = await getOptionalUser();
  if (!user) throw new ApiError(401, "Not authenticated");

  const workspace = await resolveWorkspace(user.id);
  if (!workspace) throw new ApiError(403, "No workspace — create one first");

  if (action && !can(workspace.role, action)) {
    throw new ApiError(403, "Your role does not allow this action");
  }

  return { userId: user.id, workspace };
}

/** Wrap a route handler body with uniform ApiError → JSON handling. */
export async function handle<T>(fn: () => Promise<T>): Promise<Response | T> {
  // API responses are inherently per-request: stop any static prerender
  // probe here so session reads below only ever run against a real request.
  await connection();
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return jsonError(err.status, err.message);
    console.error(err);
    return jsonError(500, "Something went wrong");
  }
}
