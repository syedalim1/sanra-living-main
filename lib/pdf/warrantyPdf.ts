import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { company, WARRANTY_TERMS } from "@/lib/company";
import { formatDateIST } from "@/lib/dates";
import { encodeQrMatrix } from "@/lib/pdf/qr";
import { maskName, maskPhone } from "@/lib/tracking/mask";
import {
  resolveOrderWarrantySummary,
  toPublicProductLines,
} from "@/lib/tracking/service";
import type { TrackingOrder } from "@/lib/tracking/types";

export interface WarrantyPdfInput {
  order: TrackingOrder;
  issueDate: Date;
  logoBytes?: Buffer | null;
}

const INK = rgb(0.133, 0.169, 0.161); // #222b29
const MUTED = rgb(0.318, 0.361, 0.333); // #515c55
const RUST = rgb(0.635, 0.263, 0.169); // #a2432b
const PAPER = rgb(0.953, 0.941, 0.91); // #f3f0e8
const CHALK = rgb(0.98, 0.973, 0.953); // #faf8f3
const LINE = rgb(0.843, 0.831, 0.792); // #d7d4ca
const EMERALD = rgb(0.02, 0.48, 0.34);
const WHITE = rgb(1, 1, 1);

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const VERIFY_URL = "https://sanraliving.com/track";

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function drawWrapped(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  font: PDFFont,
  size: number,
  color = INK,
  lineHeight = size + 3.5
): number {
  const lines = wrapText(text, font, size, maxWidth);
  lines.forEach((line, index) => {
    page.drawText(line, { x, y: y - index * lineHeight, size, font, color });
  });
  return y - lines.length * lineHeight;
}

function drawRight(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK
): void {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: rightX - width, y, size, font, color });
}

/**
 * Draws the official SANRA LIVING logo: embeds uploaded PNG logo when provided,
 * otherwise renders the exact Brand.tsx + public.css .sanra-brand-mark geometry.
 */
async function drawSanraBrandLogo(
  pdfDoc: PDFDocument,
  page: PDFPage,
  x: number,
  topY: number,
  regular: PDFFont,
  bold: PDFFont,
  logoBytes?: Buffer | null
): Promise<void> {
  const markSize = 31;
  const markY = topY - markSize;
  let textX = x + markSize + 10;

  let embeddedLogo = false;
  if (logoBytes && logoBytes.length > 0) {
    try {
      const img = await pdfDoc.embedPng(logoBytes);
      const dims = img.scaleToFit(120, 36);
      page.drawImage(img, {
        x,
        y: topY - dims.height,
        width: dims.width,
        height: dims.height,
      });
      textX = x + dims.width + 10;
      embeddedLogo = true;
    } catch {
      try {
        const sharp = (await import("sharp")).default;
        const normalized = await sharp(logoBytes).png().toBuffer();
        const img = await pdfDoc.embedPng(normalized);
        const dims = img.scaleToFit(120, 36);
        page.drawImage(img, {
          x,
          y: topY - dims.height,
          width: dims.width,
          height: dims.height,
        });
        textX = x + dims.width + 10;
        embeddedLogo = true;
      } catch {
        embeddedLogo = false;
      }
    }
  }

  if (!embeddedLogo) {
    // Exact 31x31 .sanra-brand-mark square in --rust (#a2432b)
    page.drawRectangle({
      x,
      y: markY,
      width: markSize,
      height: markSize,
      color: RUST,
    });

    // Exact CSS geometry: top:7 left:7 width:12 height:12 border-top+right:2px white skewY(-15deg)
    // CSS coords (top-left origin): (7, 8.61) -> (19, 5.39) -> (19, 17.39)
    // Mirrored: (24, 22.39) -> (12, 25.61) -> (12, 13.61)
    const stroke = 2;
    page.drawLine({
      start: { x: x + 7, y: topY - 8.61 },
      end: { x: x + 19, y: topY - 5.39 },
      thickness: stroke,
      color: WHITE,
    });
    page.drawLine({
      start: { x: x + 19, y: topY - 5.39 },
      end: { x: x + 19, y: topY - 17.39 },
      thickness: stroke,
      color: WHITE,
    });

    page.drawLine({
      start: { x: x + 24, y: topY - 22.39 },
      end: { x: x + 12, y: topY - 25.61 },
      thickness: stroke,
      color: WHITE,
    });
    page.drawLine({
      start: { x: x + 12, y: topY - 25.61 },
      end: { x: x + 12, y: topY - 13.61 },
      thickness: stroke,
      color: WHITE,
    });
  }

  const wordmarkY = markY + 12;
  page.drawText("SANRA", {
    x: textX,
    y: wordmarkY,
    size: 16,
    font: bold,
    color: INK,
  });
  const sanraWidth = bold.widthOfTextAtSize("SANRA", 16);
  page.drawText(" LIVING", {
    x: textX + sanraWidth,
    y: wordmarkY,
    size: 16,
    font: regular,
    color: INK,
  });
  page.drawText("INDIAN MAKE STEEL INDUSTRIES", {
    x: textX,
    y: wordmarkY - 10.5,
    size: 7.2,
    font: bold,
    color: RUST,
  });
}

function drawQrCode(
  page: PDFPage,
  payload: string,
  x: number,
  y: number,
  boxSize: number
): void {
  const matrix = encodeQrMatrix(payload);
  const count = matrix.length;
  const quiet = 2;
  const moduleSize = boxSize / (count + quiet * 2);

  page.drawRectangle({
    x,
    y,
    width: boxSize,
    height: boxSize,
    color: WHITE,
    borderColor: LINE,
    borderWidth: 0.8,
  });

  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (!matrix[r][c]) continue;
      page.drawRectangle({
        x: x + (c + quiet) * moduleSize,
        y: y + boxSize - (r + quiet + 1) * moduleSize,
        width: moduleSize + 0.05,
        height: moduleSize + 0.05,
        color: INK,
      });
    }
  }
}

async function loadFonts(
  pdfDoc: PDFDocument
): Promise<{ regular: PDFFont; bold: PDFFont }> {
  const fontDir = path.join(process.cwd(), "lib", "fonts");
  const [regularBytes, boldBytes] = await Promise.all([
    readFile(path.join(fontDir, "NotoSans-Regular.ttf")),
    readFile(path.join(fontDir, "NotoSans-Bold.ttf")),
  ]);

  pdfDoc.registerFontkit(fontkit);

  return {
    regular: await pdfDoc.embedFont(regularBytes, { subset: true }),
    bold: await pdfDoc.embedFont(boldBytes, { subset: true }),
  };
}

export async function buildWarrantyPdf(
  input: WarrantyPdfInput
): Promise<Uint8Array> {
  const { order, issueDate, logoBytes } = input;
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const { regular, bold } = await loadFonts(pdfDoc);
  const rightX = PAGE_WIDTH - MARGIN;

  const summary = resolveOrderWarrantySummary(order);
  const warrantyPeriodText = summary.periodLabel ?? "As specified";
  const expirySummaryText = summary.isMixed
    ? `Per item (up to ${formatDateIST(summary.expiryDate)})`
    : formatDateIST(summary.expiryDate);

  // Background & double border frame
  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: CHALK,
  });
  page.drawRectangle({
    x: 18,
    y: 18,
    width: PAGE_WIDTH - 36,
    height: PAGE_HEIGHT - 36,
    borderColor: INK,
    borderWidth: 1.2,
  });
  page.drawRectangle({
    x: 23,
    y: 23,
    width: PAGE_WIDTH - 46,
    height: PAGE_HEIGHT - 46,
    borderColor: LINE,
    borderWidth: 0.6,
  });

  // Diagonal watermark
  page.drawText("SANRA LIVING", {
    x: 105,
    y: PAGE_HEIGHT / 2 - 45,
    size: 58,
    font: bold,
    color: rgb(0.45, 0.45, 0.43),
    opacity: 0.055,
    rotate: degrees(32),
  });
  page.drawText("ORIGINAL FACTORY WARRANTY", {
    x: 135,
    y: PAGE_HEIGHT / 2 - 82,
    size: 19,
    font: bold,
    color: RUST,
    opacity: 0.055,
    rotate: degrees(32),
  });

  // Top Header: Original SANRA LIVING Logo (left) & Manufacturer Details (right)
  const headerTop = PAGE_HEIGHT - 40;
  await drawSanraBrandLogo(pdfDoc, page, MARGIN, headerTop, regular, bold, logoBytes);

  const mfgLines = [
    company.address,
    [company.phone, company.secondaryPhone].filter(Boolean).join("  |  "),
    [company.email, "https://sanraliving.com"].join("  |  "),
    company.gstin ? `GSTIN: ${company.gstin}` : "",
  ].filter(Boolean);

  let mfgY = headerTop - 5;
  for (const line of mfgLines) {
    const wrapped = wrapText(line, regular, 7.6, 255);
    for (const wLine of wrapped) {
      drawRight(page, wLine, rightX, mfgY, regular, 7.6, MUTED);
      mfgY -= 10;
    }
  }

  let y = Math.min(headerTop - 44, mfgY - 4);
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: rightX, y },
    thickness: 2,
    color: RUST,
  });

  // Title Banner
  y -= 14;
  page.drawRectangle({
    x: MARGIN,
    y: y - 42,
    width: CONTENT_WIDTH,
    height: 44,
    color: INK,
  });
  page.drawText("DIGITAL WARRANTY CERTIFICATE", {
    x: MARGIN + 14,
    y: y - 20,
    size: 15,
    font: bold,
    color: WHITE,
  });
  page.drawText("OFFICIAL STRUCTURAL & FABRICATION GUARANTEE", {
    x: MARGIN + 14,
    y: y - 33,
    size: 7.5,
    font: regular,
    color: PAPER,
  });

  drawRight(page, `TRACKING CODE: ${order.tracking_code}`, rightX - 14, y - 19, bold, 9.5, WHITE);
  drawRight(page, `ISSUED: ${formatDateIST(issueDate)} (IST)`, rightX - 14, y - 33, regular, 7.5, PAPER);

  y -= 56;

  // 4-Cell Summary Grid
  const cardHeight = 46;
  const colW = CONTENT_WIDTH / 4;
  const summaryCells: Array<[string, string, boolean]> = [
    ["CUSTOMER", `${maskName(order.customer_name_masked)} · ${maskPhone(order.phone_last_4)}`, false],
    ["HANDOVER DATE (START)", formatDateIST(summary.startDate), false],
    ["COVERAGE PERIOD", warrantyPeriodText, false],
    ["WARRANTY EXPIRY (IST)", expirySummaryText, true],
  ];

  page.drawRectangle({
    x: MARGIN,
    y: y - cardHeight,
    width: CONTENT_WIDTH,
    height: cardHeight,
    color: PAPER,
    borderColor: LINE,
    borderWidth: 0.75,
  });

  summaryCells.forEach(([label, value, highlight], idx) => {
    const cellX = MARGIN + idx * colW;
    if (idx > 0) {
      page.drawLine({
        start: { x: cellX, y },
        end: { x: cellX, y: y - cardHeight },
        thickness: 0.6,
        color: LINE,
      });
    }
    page.drawText(label, {
      x: cellX + 8,
      y: y - 15,
      size: 6.8,
      font: bold,
      color: MUTED,
    });
    const valueLines = wrapText(value, bold, 8.6, colW - 14);
    valueLines.slice(0, 2).forEach((vLine, lIdx) => {
      page.drawText(vLine, {
        x: cellX + 8,
        y: y - 29 - lIdx * 10,
        size: 8.6,
        font: bold,
        color: highlight ? EMERALD : INK,
      });
    });
  });

  y -= cardHeight + 18;

  // Products Covered Section (renders per-item warranty periods & expiry dates when mixed)
  page.drawText("PRODUCTS COVERED UNDER THIS CERTIFICATE", {
    x: MARGIN,
    y,
    size: 8.5,
    font: bold,
    color: INK,
  });
  y -= 10;

  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: CONTENT_WIDTH,
    height: 18,
    color: PAPER,
    borderColor: LINE,
    borderWidth: 0.5,
  });
  page.drawText("ITEM DESCRIPTION", { x: MARGIN + 8, y: y - 12, size: 7.2, font: bold, color: MUTED });
  drawRight(page, "SIZE / QTY / WARRANTY COVERAGE", rightX - 8, y - 12, bold, 7.2, MUTED);
  y -= 18;

  const allLines = toPublicProductLines(order.configured_items_json, summary.startDate);
  const lines = allLines.slice(0, 10);

  lines.forEach((line, idx) => {
    const rowH = 19;
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_WIDTH,
        height: rowH,
        color: rgb(0.965, 0.958, 0.935),
      });
    }
    page.drawText(line.name.slice(0, 48), {
      x: MARGIN + 8,
      y: y - 13,
      size: 8.4,
      font: bold,
      color: INK,
    });
    const itemCoverage = line.warranty_years != null
      ? `${line.warranty_years} Yr${line.warranty_years === 1 ? "" : "s"}${
          line.warranty_expiry_date ? ` (Exp ${formatDateIST(line.warranty_expiry_date)})` : ""
        }`
      : line.warranty_label || (summary.uniformYears != null ? `${summary.uniformYears} Yrs` : "");
    const rightText = [line.size, `Qty ${line.quantity}`, itemCoverage]
      .filter(Boolean)
      .join("  •  ");
    drawRight(page, rightText, rightX - 8, y - 13, regular, 7.8, MUTED);
    page.drawLine({
      start: { x: MARGIN, y: y - rowH },
      end: { x: rightX, y: y - rowH },
      thickness: 0.4,
      color: LINE,
    });
    y -= rowH;
  });

  if (allLines.length > 10) {
    y -= 12;
    page.drawText(`+ ${allLines.length - 10} additional item(s) covered in order record ${order.tracking_code}.`, {
      x: MARGIN + 8,
      y,
      size: 7.8,
      font: regular,
      color: MUTED,
    });
  }

  y -= 18;

  // Warranty Terms
  page.drawText("WARRANTY COVERAGE & TERMS", {
    x: MARGIN,
    y,
    size: 8.5,
    font: bold,
    color: INK,
  });
  y -= 14;

  const headline = summary.isMixed
    ? `Coverage period: Item-specific warranty periods (${warrantyPeriodText}) starting from recorded handover date ${formatDateIST(summary.startDate)} (IST).`
    : summary.startDate
    ? `Coverage period: ${warrantyPeriodText} starting from recorded handover date ${formatDateIST(summary.startDate)} through ${formatDateIST(summary.expiryDate)} (IST).`
    : `Coverage period: ${warrantyPeriodText} from the recorded handover date.`;

  y = drawWrapped(page, headline, MARGIN, y, CONTENT_WIDTH, bold, 8.6, INK, 11.5);
  y -= 2;

  const customTerms = summary.combinedTerms;
  const termsText = customTerms ? `${customTerms} ${WARRANTY_TERMS}` : WARRANTY_TERMS;
  y = drawWrapped(page, termsText, MARGIN, y, CONTENT_WIDTH, regular, 8.3, MUTED, 11.5);
  y -= 8;

  // Standard Exclusions
  page.drawText("STANDARD EXCLUSIONS", {
    x: MARGIN,
    y,
    size: 8.5,
    font: bold,
    color: INK,
  });
  y -= 13;

  const exclusions = [
    "Misuse, accidental impact, or use outside the rated commercial/residential purpose.",
    "Overloading beyond rated structural capacity or unauthorized welding/modifications.",
    "Exposure to harsh acids/salts on non-stainless mild steel surfaces or natural granite/wood wear.",
  ];

  for (const exclusion of exclusions) {
    page.drawText("•", { x: MARGIN, y, size: 8.2, font: bold, color: RUST });
    y = drawWrapped(page, exclusion, MARGIN + 11, y, CONTENT_WIDTH - 11, regular, 8, MUTED, 10.5);
    y -= 2;
  }

  // Verification Footer with QR Code
  const footerTop = 122;
  page.drawLine({
    start: { x: MARGIN, y: footerTop },
    end: { x: rightX, y: footerTop },
    thickness: 0.8,
    color: LINE,
  });

  const qrSize = 72;
  const qrX = rightX - qrSize;
  const qrY = 36;
  drawQrCode(page, VERIFY_URL, qrX, qrY, qrSize);

  page.drawText("AUTHENTICITY & VERIFICATION", {
    x: MARGIN,
    y: footerTop - 16,
    size: 8,
    font: bold,
    color: RUST,
  });
  page.drawText("Manufactured by Indian Make Steel Industries · SIDCO Coimbatore", {
    x: MARGIN,
    y: footerTop - 30,
    size: 8.5,
    font: bold,
    color: INK,
  });
  drawWrapped(
    page,
    `Scan the QR code or open ${VERIFY_URL} with Tracking Code ${order.tracking_code} and the last 4 digits of your registered phone number to verify this certificate online.`,
    MARGIN,
    footerTop - 44,
    CONTENT_WIDTH - qrSize - 18,
    regular,
    7.8,
    MUTED,
    10.5
  );
  page.drawText(`Support: ${company.phone} · ${company.email}`, {
    x: MARGIN,
    y: 38,
    size: 7.8,
    font: regular,
    color: MUTED,
  });

  return pdfDoc.save();
}
