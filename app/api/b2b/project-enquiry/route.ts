import "server-only";

import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { getClientIp } from "@/lib/tracking/ip";
import { checkLeadRateLimit } from "@/lib/b2b/rateLimit";
import { hasHoneypot } from "@/lib/b2b/leads";
import { saveLead } from "@/lib/b2b/leadSave";
import {
  ALLOWED_ENQUIRY_EXTENSIONS,
  MAX_ENQUIRY_FILES,
  MAX_SINGLE_FILE_BYTES,
  MAX_TOTAL_FILES_BYTES,
  PROJECT_ENQUIRY_BUCKET,
  ProjectEnquirySchema,
  cleanText,
  fileExtension,
  generateEnquiryReference,
  sanitizeStorageFilename,
} from "@/lib/b2b/projectEnquiry";
import {
  buildProjectEnquiryWhatsAppUrl,
  sendOptionalProjectEnquiryEmail,
} from "@/lib/b2b/notifications";

const NO_STORE = { "Cache-Control": "no-store" };

interface UploadedFileMeta {
  name: string;
  path: string;
  size: number;
  mime: string;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);

  if (!(await checkLeadRateLimit(ip))) {
    return NextResponse.json(
      { error: "Too many enquiry requests. Please wait a few minutes and try again." },
      { status: 429, headers: NO_STORE }
    );
  }

  try {
    const formData = await req.formData();

    const parsed = ProjectEnquirySchema.safeParse({
      submissionToken: String(formData.get("submissionToken") ?? ""),
      name: String(formData.get("name") ?? ""),
      company: String(formData.get("company") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      email: String(formData.get("email") ?? ""),
      customerType: String(formData.get("customerType") ?? ""),
      projectName: String(formData.get("projectName") ?? ""),
      projectLocation: String(formData.get("projectLocation") ?? ""),
      projectType: String(formData.get("projectType") ?? ""),
      fabricationService: String(formData.get("fabricationService") ?? ""),
      material: String(formData.get("material") ?? ""),
      dimensions: String(formData.get("dimensions") ?? ""),
      quantity: String(formData.get("quantity") ?? ""),
      finishRequirements: String(formData.get("finishRequirements") ?? ""),
      budgetRange: String(formData.get("budgetRange") ?? ""),
      deliveryDate: String(formData.get("deliveryDate") ?? ""),
      additionalInstructions: String(formData.get("additionalInstructions") ?? ""),
      contactConsent: formData.get("contactConsent") === "true",
      privacyAcknowledged: formData.get("privacyAcknowledged") === "true",
      leadSource: String(formData.get("leadSource") ?? ""),
      utmSource: String(formData.get("utmSource") ?? ""),
      utmMedium: String(formData.get("utmMedium") ?? ""),
      utmCampaign: String(formData.get("utmCampaign") ?? ""),
      utmTerm: String(formData.get("utmTerm") ?? ""),
      utmContent: String(formData.get("utmContent") ?? ""),
      website: String(formData.get("website") ?? ""),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check all required fields and consent checkboxes." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (hasHoneypot(parsed.data.website)) {
      return NextResponse.json(
        { error: "Submission could not be processed." },
        { status: 400, headers: NO_STORE }
      );
    }

    // Validate uploaded files
    const rawFiles = formData
      .getAll("files")
      .filter((item): item is File => item instanceof File && item.size > 0);

    if (rawFiles.length > MAX_ENQUIRY_FILES) {
      return NextResponse.json(
        { error: `You can attach up to ${MAX_ENQUIRY_FILES} files per enquiry.` },
        { status: 400, headers: NO_STORE }
      );
    }

    let totalBytes = 0;
    for (const file of rawFiles) {
      const ext = fileExtension(file.name);
      if (!ALLOWED_ENQUIRY_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          {
            error: `Unsupported file type ".${ext}". Allowed: PDF, JPG, PNG, WebP, DWG, DXF, SKP, XLSX, CSV.`,
          },
          { status: 400, headers: NO_STORE }
        );
      }
      if (file.size > MAX_SINGLE_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 10 MB per-file limit.` },
          { status: 400, headers: NO_STORE }
        );
      }
      totalBytes += file.size;
    }
    if (totalBytes > MAX_TOTAL_FILES_BYTES) {
      return NextResponse.json(
        { error: "Total attached files exceed 25 MB." },
        { status: 400, headers: NO_STORE }
      );
    }

    const db = createServerClient();

    // Duplicate submission protection
    const existing = await db
      .from("project_enquiries")
      .select("enquiry_ref")
      .eq("submission_token", parsed.data.submissionToken)
      .maybeSingle();

    if (!existing.error && existing.data?.enquiry_ref) {
      const whatsappUrl = buildProjectEnquiryWhatsAppUrl({
        enquiryRef: existing.data.enquiry_ref,
        name: parsed.data.name,
        company: parsed.data.company,
        phone: parsed.data.phone,
        customerType: parsed.data.customerType,
        projectName: parsed.data.projectName,
        projectLocation: parsed.data.projectLocation,
        fabricationService: parsed.data.fabricationService,
        material: parsed.data.material,
      });
      return NextResponse.json(
        {
          enquiryRef: existing.data.enquiry_ref,
          whatsappUrl,
          message: "Your enquiry was already recorded.",
        },
        { status: 200, headers: NO_STORE }
      );
    }

    const enquiryRef = generateEnquiryReference();
    const uploadedFiles: UploadedFileMeta[] = [];

    // Upload drawings/documents to private bucket if present
    for (const file of rawFiles) {
      const safeName = sanitizeStorageFilename(file.name);
      const storagePath = `${enquiryRef}/${randomUUID()}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      const { error: uploadErr } = await db.storage
        .from(PROJECT_ENQUIRY_BUCKET)
        .upload(storagePath, buffer, {
          contentType: file.type || "application/octet-stream",
          cacheControl: "300",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          {
            error:
              "Private file storage is not yet provisioned for attachments. Please submit without files or share drawings via WhatsApp.",
          },
          { status: 500, headers: NO_STORE }
        );
      }

      uploadedFiles.push({
        name: safeName,
        path: storagePath,
        size: file.size,
        mime: file.type || "application/octet-stream",
      });
    }

    const cleanPayload = {
      enquiry_ref: enquiryRef,
      submission_token: parsed.data.submissionToken,
      name: cleanText(parsed.data.name),
      company: cleanText(parsed.data.company) || null,
      phone: parsed.data.phone,
      email: cleanText(parsed.data.email) || null,
      customer_type: parsed.data.customerType,
      project_name: cleanText(parsed.data.projectName),
      project_location: cleanText(parsed.data.projectLocation),
      project_type: cleanText(parsed.data.projectType),
      fabrication_service: cleanText(parsed.data.fabricationService),
      material: cleanText(parsed.data.material),
      dimensions: cleanText(parsed.data.dimensions) || null,
      quantity: cleanText(parsed.data.quantity) || null,
      finish_requirements: cleanText(parsed.data.finishRequirements) || null,
      budget_range: cleanText(parsed.data.budgetRange) || null,
      delivery_date: parsed.data.deliveryDate || null,
      additional_instructions: cleanText(parsed.data.additionalInstructions) || null,
      uploaded_files: uploadedFiles,
      contact_consent: parsed.data.contactConsent,
      privacy_acknowledged: parsed.data.privacyAcknowledged,
      lead_source: cleanText(parsed.data.leadSource) || "/request-project-quote",
      utm_source: cleanText(parsed.data.utmSource) || null,
      utm_medium: cleanText(parsed.data.utmMedium) || null,
      utm_campaign: cleanText(parsed.data.utmCampaign) || null,
      utm_term: cleanText(parsed.data.utmTerm) || null,
      utm_content: cleanText(parsed.data.utmContent) || null,
      lead_status: "New",
      quotation_status: "Pending",
    };

    const { error: insertErr } = await db
      .from("project_enquiries")
      .insert(cleanPayload);

    if (insertErr) {
      // Graceful fallback into existing leads table if migration is not yet applied
      await saveLead(db, {
        kind: "BULK_QUOTE",
        name: cleanPayload.name,
        phone: cleanPayload.phone,
        email: cleanPayload.email,
        company: cleanPayload.company,
        city: cleanPayload.project_location,
        details: {
          enquiry_ref: enquiryRef,
          customer_type: cleanPayload.customer_type,
          project_name: cleanPayload.project_name,
          project_type: cleanPayload.project_type,
          fabrication_service: cleanPayload.fabrication_service,
          material: cleanPayload.material,
          dimensions: cleanPayload.dimensions,
          quantity: cleanPayload.quantity,
          finish_requirements: cleanPayload.finish_requirements,
          budget_range: cleanPayload.budget_range,
          delivery_date: cleanPayload.delivery_date,
          additional_instructions: cleanPayload.additional_instructions,
          lead_source: cleanPayload.lead_source,
          utm_source: cleanPayload.utm_source,
          utm_campaign: cleanPayload.utm_campaign,
        },
      });
    }

    const notifyPayload = {
      enquiryRef,
      name: cleanPayload.name,
      company: cleanPayload.company ?? "",
      phone: cleanPayload.phone,
      customerType: cleanPayload.customer_type,
      projectName: cleanPayload.project_name,
      projectLocation: cleanPayload.project_location,
      fabricationService: cleanPayload.fabrication_service,
      material: cleanPayload.material,
    };

    await sendOptionalProjectEnquiryEmail(notifyPayload);
    const whatsappUrl = buildProjectEnquiryWhatsAppUrl(notifyPayload);

    return NextResponse.json(
      {
        enquiryRef,
        whatsappUrl,
        message:
          "Your project enquiry has been logged with Indian Make Steel Industries.",
      },
      { status: 200, headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Could not submit your project enquiry right now. Please try again or contact us on WhatsApp.",
      },
      { status: 500, headers: NO_STORE }
    );
  }
}
