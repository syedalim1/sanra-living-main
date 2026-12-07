import { randomBytes } from "node:crypto";
import { z } from "zod";
import { stripHtml } from "@/lib/b2b/leads";

export const CUSTOMER_TYPES = [
  "Architect",
  "Interior Designer",
  "Contractor",
  "Business",
  "Individual",
] as const;

export const PROJECT_LEAD_STATUSES = [
  "New",
  "Contacted",
  "Requirement Review",
  "Quotation Preparation",
  "Quotation Sent",
  "Negotiation",
  "Confirmed",
  "In Production",
  "Completed",
  "Lost",
] as const;

export type ProjectLeadStatus = (typeof PROJECT_LEAD_STATUSES)[number];

export const ALLOWED_ENQUIRY_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "dwg",
  "dxf",
  "skp",
  "xlsx",
  "csv",
]);

export const MAX_ENQUIRY_FILES = 5;
export const MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_TOTAL_FILES_BYTES = 25 * 1024 * 1024; // 25 MB
export const PROJECT_ENQUIRY_BUCKET = "project-enquiries";

export const ProjectEnquirySchema = z.object({
  submissionToken: z.string().trim().min(8).max(80),
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).optional().default(""),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, { message: "Enter a valid 10-digit Indian mobile number." }),
  email: z.union([z.string().trim().email().max(200), z.literal("")]).optional().default(""),
  customerType: z.enum(CUSTOMER_TYPES),

  projectName: z.string().trim().min(2).max(160),
  projectLocation: z.string().trim().min(2).max(120),
  projectType: z.string().trim().min(2).max(120),
  fabricationService: z.string().trim().min(2).max(140),
  material: z.string().trim().min(2).max(120),
  dimensions: z.string().trim().max(240).optional().default(""),
  quantity: z.string().trim().max(100).optional().default(""),
  finishRequirements: z.string().trim().max(240).optional().default(""),
  budgetRange: z.string().trim().max(100).optional().default(""),
  deliveryDate: z.union([z.iso.date(), z.literal("")]).optional().default(""),

  additionalInstructions: z.string().trim().max(2000).optional().default(""),

  contactConsent: z.literal(true),
  privacyAcknowledged: z.literal(true),

  leadSource: z.string().trim().max(200).optional().default(""),
  utmSource: z.string().trim().max(120).optional().default(""),
  utmMedium: z.string().trim().max(120).optional().default(""),
  utmCampaign: z.string().trim().max(120).optional().default(""),
  utmTerm: z.string().trim().max(120).optional().default(""),
  utmContent: z.string().trim().max(120).optional().default(""),
  website: z.string().max(200).optional().default(""),
});

export type ProjectEnquiryInput = z.infer<typeof ProjectEnquirySchema>;

export function generateEnquiryReference(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = randomBytes(2).toString("hex").toUpperCase();
  return `SLQ-${ym}-${rand}`;
}

export function cleanText(val: string | null | undefined): string {
  return stripHtml(val ?? "");
}

export function fileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() ?? "" : "";
}

export function sanitizeStorageFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 80);
}
