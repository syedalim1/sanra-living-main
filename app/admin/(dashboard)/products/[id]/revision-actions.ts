"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { restoreProductRevisionSnapshot } from "@/lib/admin/productRevisions";

export interface RevisionActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const RestoreSchema = z.object({
  product_id: z.string().uuid(),
  revision_id: z.string().min(1).max(80),
});

export async function restoreProductRevisionAction(
  _prev: RevisionActionState,
  formData: FormData
): Promise<RevisionActionState> {
  const session = await requireAdmin();
  const parsed = RestoreSchema.safeParse({
    product_id: formData.get("product_id"),
    revision_id: formData.get("revision_id"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid snapshot reference." };
  }

  const db = createServerClient();
  const result = await restoreProductRevisionSnapshot(
    db,
    parsed.data.product_id,
    parsed.data.revision_id,
    session.email
  );
  if (result.ok) {
    revalidatePath(`/admin/products/${parsed.data.product_id}`);
  }
  return result;
}
