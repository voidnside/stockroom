import type { NextRequest } from "next/server";
import { cookies } from "next/headers";

import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/workspace";
import { ApiError, handle, parseOrThrow } from "@/lib/api";
import { getOptionalUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { workspaceSchema } from "@/lib/validation/workspace";

export async function GET() {
  return handle(async () => {
    const user = await getOptionalUser();
    if (!user) throw new ApiError(401, "Not authenticated");

    const memberships = await db.membership.findMany({
      where: { userId: user.id },
      include: { workspace: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });

    return Response.json({
      workspaces: memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        role: m.role,
      })),
    });
  });
}

/** Create a workspace and make the caller its OWNER (also makes it active). */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await getOptionalUser();
    if (!user) throw new ApiError(401, "Not authenticated");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(workspaceSchema, body);

    const workspace = await db.workspace.create({
      data: {
        name: input.name,
        memberships: { create: { userId: user.id, role: "OWNER" } },
      },
    });

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspace.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return Response.json({ workspace: { id: workspace.id, name: workspace.name } }, { status: 201 });
  });
}
