import "server-only";
import { company, whatsappHref } from "@/lib/company";

export interface ProjectNotificationPayload {
  enquiryRef: string;
  name: string;
  company: string;
  phone: string;
  customerType: string;
  projectName: string;
  projectLocation: string;
  fabricationService: string;
  material: string;
}

/**
 * Builds a pre-filled WhatsApp Factory Desk handoff URL (no paid API required).
 */
export function buildProjectEnquiryWhatsAppUrl(
  payload: ProjectNotificationPayload
): string {
  const lines = [
    `Hello SANRA LIVING, I just submitted project enquiry *${payload.enquiryRef}*.`,
    `Name: ${payload.name}${payload.company ? ` (${payload.company})` : ""}`,
    `Role: ${payload.customerType}`,
    `Project: ${payload.projectName} — ${payload.projectLocation}`,
    `Service: ${payload.fabricationService} (${payload.material})`,
  ];
  return whatsappHref(lines.join("\n"), company.whatsappNumber);
}

/**
 * Optional email notification hook via Resend API when configured.
 * Set RESEND_API_KEY and ENQUIRY_NOTIFY_EMAIL in environment variables to enable.
 * Never throws or blocks enquiry submission if credentials are not configured.
 */
export async function sendOptionalProjectEnquiryEmail(
  payload: ProjectNotificationPayload
): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const toEmail =
    process.env.ENQUIRY_NOTIFY_EMAIL?.trim() || company.email;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";

  if (!apiKey || !toEmail) {
    return { sent: false, reason: "Email credentials not configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `[${payload.enquiryRef}] New Project Enquiry — ${payload.projectName}`,
        text: [
          `Reference: ${payload.enquiryRef}`,
          `Customer: ${payload.name} (${payload.customerType})`,
          `Company: ${payload.company || "N/A"}`,
          `Phone: ${payload.phone}`,
          `Location: ${payload.projectLocation}`,
          `Service: ${payload.fabricationService}`,
          `Material: ${payload.material}`,
        ].join("\n"),
      }),
    });

    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "Network error" };
  }
}
