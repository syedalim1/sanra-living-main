import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { company, WARRANTY_TERMS } from "@/lib/company";
import { formatDateIST } from "@/lib/dates";
import { encodeQrMatrix } from "@/lib/pdf/qr";
import { maskName, maskPhone } from "@/lib/tracking/mask";
import { resolveWarrantyDates, toPublicProductLines } from "@/lib/tracking/service";
import type { TrackingOrder } from "@/lib/tracking/types";

export interface WarrantyPdfInput {
  order: TrackingOrder;
  issueDate: Date;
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
 * Draws the original SANRA LIVING geometric emblem & wordmark (matching Brand.tsx + public.css).
 */
function drawSanraBrandLogo(
  page: PDFPage,
  x: number,
  topY: number,
  regular: PDFFont,
  bold: PDFFont
): void {
  const markSize = 30;
  const markY = topY - markSize;

  // Rust square background
  page.drawRectangle({
    x,
    y: markY,
    width: markSize,
    height: markSize,
    color: RUST,
  });

  // Top-right corner bracket (skewed -15deg feel via geometric polygon/lines)
  const stroke = 1.9;
  const inset = 6.5;
  // Upper bracket
  page.drawLine({
    start: { x: x + inset, y: markY + markSize - inset - 2 },
    end: { x: x + inset + 12, y: markY + markSize - inset + 1 },
    thickness: stroke,
    color: WHITE,
  });
  page.drawLine({
    start: { x: x + inset + 12, y: markY + markSize - inset + 1 },
    end: { x: x + inset + 12, y: markY + markSize - inset - 10 },
    thickness: stroke,
    color: WHITE,
  });

  // Lower mirrored bracket
  page.drawLine({
    start: { x: x + markSize - inset, y: markY + inset + 2 },
    end: { x: x + markSize - inset - 12, y: markY + inset - 1 },
    thickness: stroke,
    color: WHITE,
  });
  page.drawLine({
    start: { x: x + markSize - inset - 12, y: markY + inset - 1 },
    end: { x: x + markSize - inset - 12, y: markY + inset + 10 },
    thickness: stroke,
    color: WHITE,
  });

  // Wordmark: SANRA (bold) + LIVING (regular)
  const textX = x + markSize + 10;
  const wordmarkY = markY + 11;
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
  const { order, issueDate } = input;
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const { regular, bold } = await loadFonts(pdfDoc);
  const rightX = PAGE_WIDTH - MARGIN;

  const { startDate, expiryDate } = resolveWarrantyDates(order);
  const warrantyYears = Number(order.warranty_years ?? 0);
  const warrantyPeriodText =
    warrantyYears > 0
      ? `${warrantyYears} Year${warrantyYears === 1 ? "" : "s"}`
      : "As specified";

  // Subtle premium background & double border frame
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
  drawSanraBrandLogo(page, MARGIN, headerTop, regular, bold);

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
    ["HANDOVER DATE (START)", formatDateIST(startDate), false],
    ["COVERAGE PERIOD", warrantyPeriodText, false],
    ["WARRANTY EXPIRY (IST)", formatDateIST(expiryDate), true],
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
    const valueLines = wrapText(value, bold, 8.8, colW - 14);
    valueLines.slice(0, 2).forEach((vLine, lIdx) => {
      page.drawText(vLine, {
        x: cellX + 8,
        y: y - 29 - lIdx * 10,
        size: 8.8,
        font: bold,
        color: highlight ? EMERALD : INK,
      });
    });
  });

  y -= cardHeight + 18;

  // Products Covered Section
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
  drawRight(page, "SIZE / SPEC & QTY", rightX - 8, y - 12, bold, 7.2, MUTED);
  y -= 18;

  const allLines = toPublicProductLines(order.configured_items_json);
  const lines = allLines.slice(0, 10);

  lines.forEach((line, idx) => {
    const rowH = 18;
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_WIDTH,
        height: rowH,
        color: rgb(0.965, 0.958, 0.935),
      });
    }
    page.drawText(line.name.slice(0, 62), {
      x: MARGIN + 8,
      y: y - 12,
      size: 8.6,
      font: bold,
      color: INK,
    });
    const rightText = [
      line.size,
      `Qty ${line.quantity}`,
      line.warranty_label || "",
    ]
      .filter(Boolean)
      .join("  •  ");
    drawRight(page, rightText, rightX - 8, y - 12, regular, 8, MUTED);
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

  const headline = startDate
    ? `Coverage period: ${warrantyPeriodText} starting from recorded handover date ${formatDateIST(startDate)} through ${formatDateIST(expiryDate)} (IST).`
    : `Coverage period: ${warrantyPeriodText} from the recorded handover date.`;

  y = drawWrapped(page, headline, MARGIN, y, CONTENT_WIDTH, bold, 8.6, INK, 11.5);
  y -= 2;

  const customTerms = order.warranty_terms?.trim();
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
