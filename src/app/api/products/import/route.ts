import type { NextRequest } from "next/server";

import { ApiError, handle, requireWorkspace } from "@/lib/api";
import { Prisma } from "@/generated/prisma/client";
import {
  commitProductImport,
  previewProductImport,
} from "@/lib/inventory/csv-import";

const MAX_FILE_BYTES = 1_000_000; // ~1 MB of CSV is thousands of rows

/**
 * Two-phase CSV import: `mode=preview` validates and returns rows/errors
 * without writing; `mode=commit` re-reads the file and writes everything
 * in one transaction (only reached with an error-free file).
 */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const { userId, workspace } = await requireWorkspace("product.create");

    const formData = await req.formData().catch(() => null);
    if (!formData) throw new ApiError(400, "Expected multipart form data");

    const mode = String(formData.get("mode") ?? "preview");
    if (mode !== "preview" && mode !== "commit") {
      throw new ApiError(400, "mode must be preview or commit");
    }

    const file = formData.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Attach a CSV file");
    if (file.size > MAX_FILE_BYTES) {
      throw new ApiError(400, "File is too large (max 1 MB)");
    }

    const text = await file.text();
    const preview = await previewProductImport(text, workspace.workspaceId);

    if (mode === "preview") {
      return Response.json(preview);
    }

    if (preview.errors.length > 0) {
      throw new ApiError(400, "Fix the highlighted rows before importing");
    }
    if (preview.rows.length === 0) {
      throw new ApiError(400, "The file has no valid rows");
    }

    try {
      const result = await commitProductImport(preview, {
        workspaceId: workspace.workspaceId,
        userId,
      });
      return Response.json(result, { status: 201 });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new ApiError(409, "A SKU was created concurrently — try again");
      }
      throw err;
    }
  });
}
