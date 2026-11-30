import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/workspace";
import { ApiError, handle, parseOrThrow } from "@/lib/api";
import { getOptionalUser } from "@/lib/auth";
import { db } from "@/lib/db";

const switchSchema = z.object({
  workspaceId: z.string().min(1, { error: "Choose a workspace" }),
});

/** Switch the caller's active workspace (validated against membership). */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await getOptionalUser();
    if (!user) throw new ApiError(401, "Not authenticated");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(switchSchema, body);

    const membership = await db.membership.findUnique({
      where: {
        userId_workspaceId: { userId: user.id, workspaceId: input.workspaceId },
      },
      include: { workspace: { select: { id: true, name: true } } },
    });
    if (!membership) throw new ApiError(403, "You are not a member of that workspace");

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, input.workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return Response.json({
      workspace: { id: membership.workspace.id, name: membership.workspace.name },
    });
  });
}
