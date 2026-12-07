import { NextResponse } from "next/server";
import { company } from "@/lib/company";
import { SITE_URL } from "@/lib/site";

export async function GET() {
  const lines = [
    "SANRA LIVING — ARCHITECT & TRADE PROJECT BRIEF CHECKLIST",
    `Manufactured by ${company.manufacturer}`,
    `${company.address}`,
    `Website: ${SITE_URL} | Quote Desk: ${SITE_URL}/request-project-quote`,
    "======================================================================",
    "",
    "1. STUDIO & CONTACT DETAILS",
    "[ ] Name & Role (Architect / Interior Designer / Contractor / Brand)",
    "[ ] Studio / Firm Name",
    "[ ] Phone / WhatsApp & Work Email",
    "[ ] Project City & Site Delivery Location",
    "",
    "2. PROJECT & FABRICATION SCOPE",
    "[ ] Project Type (Residential / Hospitality / Retail / Office / Institutional)",
    "[ ] Required Fabrication Service (Custom Metalwork / Furniture / Bases / Fixtures)",
    "[ ] Itemized BOQ or Quantity Schedule",
    "[ ] Overall Dimensions (Length x Width x Height in mm or ft)",
    "[ ] Drawings / Elevations / Reference Sketches (PDF, DWG, DXF, SKP, or Photos)",
    "",
    "3. MATERIALS, FINISHES & DUTY",
    "[ ] Frame Material: Mild Steel (MS) or Stainless Steel (SS)",
    "[ ] Finish Preference: Powder-coated shade / Brushed SS / Polished SS",
    "[ ] Top / Seat Pairings: Natural Granite / Rubberwood / Plywood / Supplied on-site",
    "[ ] Structural Grade: Economy / Standard / Heavy Duty",
    "",
    "4. LOGISTICS, ACCESS & TIMELINE",
    "[ ] Target Delivery Date",
    "[ ] Elevator / Stairwell Clearance Limits (for knock-down / bolted splits)",
    "[ ] White-Label or Confidentiality / NDA Requirements (if applicable)",
    "",
    "Submit online: " + `${SITE_URL}/request-project-quote`,
    `Factory Desk: ${company.phone} | ${company.email}`,
  ].join("\n");

  return new NextResponse(lines, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="sanra-architect-project-brief-checklist.txt"',
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
