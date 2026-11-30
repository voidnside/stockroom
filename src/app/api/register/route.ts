import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";

import { ApiError, handle, parseOrThrow } from "@/lib/api";
import { db } from "@/lib/db";
import { registerSchema } from "@/lib/validation/auth";

/** Register a user, create their first workspace, and make them its OWNER. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const body = await req.json().catch(() => null);
    const input = parseOrThrow(registerSchema, body);

    const email = input.email.toLowerCase().trim();
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await db.user.create({
      data: { name: input.name, email, passwordHash },
    });

    await db.workspace.create({
      data: {
        name: input.businessName,
        memberships: {
          create: { userId: user.id, role: "OWNER" },
        },
      },
    });

    return Response.json({ ok: true }, { status: 201 });
  });
}
