import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { getClientIp } from "@/lib/tracking/ip";
import { checkLeadRateLimit } from "@/lib/b2b/rateLimit";
import {
  TradeEnquirySchema,
  hasHoneypot,
  sanitizeLeadText,
} from "@/lib/b2b/leads";
import { saveLead } from "@/lib/b2b/leadSave";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);

  if (!(await checkLeadRateLimit(ip))) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: NO_STORE }
    );
  }

  try {
    const body = await req.json();
    const parsed = TradeEnquirySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please complete all required trade enquiry fields and try again." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (hasHoneypot(parsed.data.website)) {
      return NextResponse.json(
        { error: "Request could not be processed." },
        { status: 400, headers: NO_STORE }
      );
    }

    const db = createServerClient();

    await saveLead(db, {
      kind: "BULK_QUOTE",
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email ?? null,
      company: parsed.data.company,
      city: parsed.data.city,
      details: {
        enquiry_channel: "ARCHITECT_TRADE_DESK",
        role: parsed.data.role,
        scope: sanitizeLeadText(parsed.data.scope),
        material_preference: sanitizeLeadText(parsed.data.materialPreference),
        drawing_link: sanitizeLeadText(parsed.data.drawingLink),
        white_label_enquiry: parsed.data.whiteLabel,
        confidentiality_requested: parsed.data.ndaRequested,
        notes: sanitizeLeadText(parsed.data.notes),
      },
    });

    return NextResponse.json(
      {
        message:
          "Your trade enquiry has been logged with our SIDCO Coimbatore fabrication desk. We will review your scope and follow up.",
      },
      { status: 200, headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not submit your enquiry. Please try again or reach us on WhatsApp." },
      { status: 500, headers: NO_STORE }
    );
  }
}
