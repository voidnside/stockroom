import type { NextRequest } from "next/server";

import { handle, parseOrThrow, requireWorkspace } from "@/lib/api";
import { db } from "@/lib/db";
import { listSuppliers } from "@/lib/queries/suppliers";
import { supplierSchema } from "@/lib/validation/supplier";

export async function GET() {
  return handle(async () => {
    const { workspace } = await requireWorkspace();
    const suppliers = await listSuppliers(workspace.workspaceId);
    return Response.json({ suppliers });
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { workspace } = await requireWorkspace("supplier.create");

    const body = await req.json().catch(() => null);
    const input = parseOrThrow(supplierSchema, body);

    const supplier = await db.supplier.create({
      data: { workspaceId: workspace.workspaceId, ...input },
    });

    return Response.json({ supplier }, { status: 201 });
  });
}
