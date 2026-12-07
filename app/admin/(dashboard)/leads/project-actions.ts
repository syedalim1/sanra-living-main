"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { PROJECT_LEAD_STATUSES } from "@/lib/b2b/projectEnquiry";

export interface ProjectEnquiryActionState {
  error?: string;
  message?: string;
}

const UpdateProjectEnquirySchema = z.object({
  id: z.string().uuid(),
  lead_status: z.enum(PROJECT_LEAD_STATUSES),
  assigned_staff: z.string().trim().max(120).optional().default(""),
  follow_up_date: z.union([z.iso.date(), z.literal("")]).optional().default(""),
  admin_notes: z.string().trim().max(2000).optional().default(""),
  estimated_value: z.string().trim().max(30).optional().default(""),
  quotation_status: z.string().trim().max(60).optional().default("Pending"),
});

export async function updateProjectEnquiryAction(
  _: ProjectEnquiryActionState,
  formData: FormData
): Promise<ProjectEnquiryActionState> {
  const admin = await requireAdmin();

  const parsed = UpdateProjectEnquirySchema.safeParse({
    id: formData.get("id"),
    lead_status: formData.get("lead_status"),
    assigned_staff: formData.get("assigned_staff") ?? "",
    follow_up_date: formData.get("follow_up_date") ?? "",
    admin_notes: formData.get("admin_notes") ?? "",
    estimated_value: formData.get("estimated_value") ?? "",
    quotation_status: formData.get("quotation_status") || "Pending",
  });

  if (!parsed.success) {
    return { error: "Please check the lead management fields." };
  }

  const numericValue =
    parsed.data.estimated_value.length > 0 &&
    Number.isFinite(Number(parsed.data.estimated_value))
      ? Number(parsed.data.estimated_value)
      : null;

  const db = createServerClient();
  const { error } = await db
    .from("project_enquiries")
    .update({
      lead_status: parsed.data.lead_status,
      assigned_staff: parsed.data.assigned_staff || null,
      follow_up_date: parsed.data.follow_up_date || null,
      admin_notes: parsed.data.admin_notes || null,
      estimated_value: numericValue,
      quotation_status: parsed.data.quotation_status || "Pending",
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { error: "Unable to update project enquiry." };
  }

  await writeAudit(db, admin.email, {
    action: "UPDATE",
    target_table: "project_enquiries",
    target_id: parsed.data.id,
    summary: `Project enquiry updated (${parsed.data.lead_status})`,
  });

  revalidatePath("/admin/leads");
  return { message: "Project enquiry updated." };
}
