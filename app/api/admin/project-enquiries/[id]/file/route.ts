import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PROJECT_ENQUIRY_BUCKET } from "@/lib/b2b/projectEnquiry";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await requireAdmin();
  const { id } = await context.params;
  const filePath = req.nextUrl.searchParams.get("path") ?? "";

  if (!id || !filePath) {
    return NextResponse.json({ error: "Missing file reference" }, { status: 400 });
  }

  const db = createServerClient();
  const { data: row, error } = await db
    .from("project_enquiries")
    .select("uploaded_files")
    .eq("id", id)
    .maybeSingle();

  if (error || !row) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  const files = Array.isArray(row.uploaded_files)
    ? (row.uploaded_files as Array<{ name: string; path: string; mime?: string }>)
    : [];
  const match = files.find((f) => f.path === filePath);
  if (!match) {
    return NextResponse.json({ error: "File not authorized for this enquiry" }, { status: 403 });
  }

  const { data: blob, error: dlErr } = await db.storage
    .from(PROJECT_ENQUIRY_BUCKET)
    .download(match.path);

  if (dlErr || !blob) {
    return NextResponse.json({ error: "Unable to download file" }, { status: 500 });
  }

  const arrayBuffer = await blob.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": match.mime || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${match.name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
