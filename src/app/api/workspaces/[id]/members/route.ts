import type { NextRequest } from "next/server";

import { ApiError, handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { db } from "@/lib/db";
import { memberSchema } from "@/lib/validation/workspace";

type Ctx = { params: Promise<{ id: string }> };

/** Members of the active workspace (callers must be members themselves). */
export async function GET(_req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const { id } = await ctx.params;
    if (id !== workspace.workspaceId) throw new ApiError(403, "Wrong workspace");

    const members = await db.membership.findMany({
      where: { workspaceId: id },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    });

    return Response.json({
      members: members.map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
      })),
    });
  });
}

/** Add an existing account to the active workspace. OWNER only. */
export async function POST(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { workspace } = await requireWorkspace("member.manage");
    const { id } = await ctx.params;
    if (id !== workspace.workspaceId) throw new ApiError(403, "Wrong workspace");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(memberSchema, body);

    const invitee = await db.user.findUnique({
      where: { email: input.email.toLowerCase().trim() },
    });
    if (!invitee) {
      throw new ApiError(404, "No account with that email — they must register first");
    }

    const existing = await db.membership.findUnique({
      where: {
        userId_workspaceId: { userId: invitee.id, workspaceId: id },
      },
    });
    if (existing) throw new ApiError(409, "Already a member of this workspace");

    await db.membership.create({
      data: { userId: invitee.id, workspaceId: id, role: input.role },
    });

    return Response.json({ ok: true }, { status: 201 });
  });
}
