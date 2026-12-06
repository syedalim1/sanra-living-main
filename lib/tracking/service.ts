import {
  maskName,
  maskPhone,
  normalizePhoneLast4,
  normalizeTrackingCode,
} from "@/lib/tracking/mask";
import { calculateWarrantyExpiryIST, isValidIsoDate } from "@/lib/dates";
import {
  STAGES,
  type PublicProductLine,
  type PublicTrackingResponse,
  type SignedPhoto,
  type Stage,
  type StageEvent,
  type TrackingOrder,
  type TrackingStore,
  type TrackingVerification,
} from "@/lib/tracking/types";

export const GENERIC_TRACKING_MESSAGE =
  "No order found. Please check your code and phone digits.";

export const TRACKING_LOCK_MESSAGE =
  "Too many attempts. Please try again later or contact us on WhatsApp.";

export const TRACKING_FAILURE_DELAY_MS = 600;
export const TRACKING_MAX_FAILURES = 5;
export const TRACKING_LOCK_WINDOW_MS = 15 * 60 * 1000;

export interface OrderWarrantySummary {
  startDate: string | null;
  expiryDate: string | null;
  uniformYears: number | null;
  isMixed: boolean;
  minYears: number | null;
  maxYears: number | null;
  periodLabel: string | null;
  combinedTerms: string | null;
  hasConfiguredWarranty: boolean;
}

export function isWarrantyEligible(
  order: Pick<TrackingOrder, "current_stage" | "delivered_on" | "warranty_expiry_date">
): boolean {
  const handedOver =
    order.current_stage === "DELIVERED" ||
    (order.current_stage === "READY" && isValidIsoDate(order.delivered_on));
  return handedOver && (isValidIsoDate(order.warranty_expiry_date) || Boolean(order.warranty_expiry_date));
}

function parseNonNegInt(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 && num <= 50 ? num : null;
}

export function toPublicProductLines(
  items: unknown,
  handoverDate?: string | null
): PublicProductLine[] {
  if (!Array.isArray(items)) return [];

  return items.slice(0, 30).flatMap((item) => {
    if (typeof item === "string") {
      const name = item.trim();
      return name ? [{ name, size: "Standard", quantity: 1 }] : [];
    }

    if (!item || typeof item !== "object") return [];

    const row = item as Record<string, unknown>;
    const nameCandidate =
      row.name ?? row.product_name ?? row.sku ?? row.product_sku;

    const name =
      typeof nameCandidate === "string" && nameCandidate.trim()
        ? nameCandidate.trim()
        : "Configured item";

    const sizeCandidate = row.size ?? row.size_label ?? row.configuration_size;
    const size =
      typeof sizeCandidate === "string" && sizeCandidate.trim()
        ? sizeCandidate.trim()
        : "Standard";

    const rawQuantity = Number(row.quantity);
    const quantity =
      Number.isInteger(rawQuantity) && rawQuantity > 0
        ? Math.min(rawQuantity, 999)
        : 1;

    const itemYears = parseNonNegInt(row.warranty_years);
    const itemTerms =
      typeof row.warranty_terms === "string" && row.warranty_terms.trim()
        ? row.warranty_terms.trim()
        : null;
    const warrantyLabel =
      typeof row.warranty_text === "string" && row.warranty_text.trim()
        ? row.warranty_text.trim()
        : itemYears != null
        ? `${itemYears} Year${itemYears === 1 ? "" : "s"}`
        : null;
    const itemExpiry =
      itemYears != null && isValidIsoDate(handoverDate)
        ? calculateWarrantyExpiryIST(handoverDate, itemYears)
        : null;

    return [{
      name,
      size,
      quantity,
      ...(itemYears != null ? { warranty_years: itemYears } : {}),
      ...(warrantyLabel ? { warranty_label: warrantyLabel } : {}),
      ...(itemExpiry ? { warranty_expiry_date: itemExpiry } : {}),
      ...(itemTerms ? { warranty_terms: itemTerms } : {}),
    }];
  });
}

/**
 * Resolves single-product or mixed-product warranty summary using only configured
 * order/item warranty fields and the actual recorded handover date (never unapproved defaults).
 */
export function resolveOrderWarrantySummary(
  order: Pick<
    TrackingOrder,
    "delivered_on" | "warranty_years" | "warranty_terms" | "warranty_expiry_date" | "configured_items_json"
  >,
  overrideHandoverDate?: string | null
): OrderWarrantySummary {
  const handoverCandidate = overrideHandoverDate ?? order.delivered_on ?? null;
  const startDate = isValidIsoDate(handoverCandidate) ? handoverCandidate : null;
  const lines = toPublicProductLines(order.configured_items_json, startDate);

  const itemYears = lines
    .map((l) => l.warranty_years)
    .filter((y): y is number => typeof y === "number");
  const distinctItemYears = [...new Set(itemYears)].sort((a, b) => a - b);

  const orderYears = parseNonNegInt(order.warranty_years);

  // Mixed when items carry multiple distinct configured warranty durations and no order-level override is set
  const isMixed = orderYears == null && distinctItemYears.length > 1;
  const uniformYears =
    orderYears != null
      ? orderYears
      : distinctItemYears.length === 1
      ? distinctItemYears[0]
      : null;

  const minYears =
    distinctItemYears.length > 0 ? distinctItemYears[0] : uniformYears;
  const maxYears =
    distinctItemYears.length > 0
      ? distinctItemYears[distinctItemYears.length - 1]
      : uniformYears;

  let periodLabel: string | null = null;
  if (isMixed && minYears != null && maxYears != null) {
    periodLabel = `${minYears}–${maxYears} Years (Per Item)`;
  } else if (uniformYears != null) {
    periodLabel = `${uniformYears} Year${uniformYears === 1 ? "" : "s"}`;
  }

  let expiryDate: string | null = null;
  if (startDate && isMixed && maxYears != null) {
    expiryDate = calculateWarrantyExpiryIST(startDate, maxYears);
  } else if (startDate && uniformYears != null) {
    expiryDate = calculateWarrantyExpiryIST(startDate, uniformYears);
  } else if (isValidIsoDate(order.warranty_expiry_date)) {
    expiryDate = order.warranty_expiry_date;
  } else if (order.warranty_expiry_date) {
    expiryDate = order.warranty_expiry_date;
  }

  const itemTermsSet = new Set<string>();
  for (const line of lines) {
    if (line.warranty_terms) itemTermsSet.add(line.warranty_terms);
  }
  const combinedTerms =
    order.warranty_terms?.trim() ||
    (itemTermsSet.size > 0 ? [...itemTermsSet].join(" ") : null);

  return {
    startDate,
    expiryDate,
    uniformYears,
    isMixed,
    minYears,
    maxYears,
    periodLabel,
    combinedTerms,
    hasConfiguredWarranty: uniformYears != null || distinctItemYears.length > 0,
  };
}

export function resolveWarrantyDates(
  order: Pick<
    TrackingOrder,
    "delivered_on" | "warranty_years" | "warranty_terms" | "warranty_expiry_date" | "configured_items_json"
  >
): { startDate: string | null; expiryDate: string | null } {
  const summary = resolveOrderWarrantySummary(order);
  return { startDate: summary.startDate, expiryDate: summary.expiryDate };
}

function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}

function buildTimeline(
  order: TrackingOrder,
  events: StageEvent[]
): Array<{ stage: Stage; at: string }> {
  const valid = events
    .filter((event) => isStage(event.stage))
    .slice()
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  if (valid.length === 0) {
    return [{ stage: order.current_stage, at: order.created_at }];
  }

  return valid.map((event) => ({ stage: event.stage, at: event.at }));
}

export function buildPublicTrackingResponse(input: {
  order: TrackingOrder;
  events: StageEvent[];
  signedPhotos: SignedPhoto[];
}): PublicTrackingResponse {
  const { order, events, signedPhotos } = input;
  const available = isWarrantyEligible(order);
  const summary = resolveOrderWarrantySummary(order);

  return {
    customer_name_masked: maskName(order.customer_name_masked),
    customer_phone_masked: maskPhone(order.phone_last_4),
    current_stage: order.current_stage,
    stage_timeline: buildTimeline(order, events),
    photos: signedPhotos.slice(0, 30).map((photo) => ({
      url: photo.url,
      caption: photo.caption ?? null,
      at: photo.at ?? null,
    })),
    product_lines: toPublicProductLines(
      order.configured_items_json,
      available ? summary.startDate : null
    ),
    warranty_start_date: available ? summary.startDate : null,
    warranty_expiry_date: available ? summary.expiryDate : null,
    warranty_years: available ? summary.uniformYears : null,
    warranty_is_mixed: available ? summary.isMixed : false,
    warranty_period_label: available ? summary.periodLabel : null,
    warranty_terms: available ? summary.combinedTerms : null,
    warranty_available: available,
  };
}

export async function verifyTracking(input: {
  code: string | null | undefined;
  last4: string | null | undefined;
  ipHash: string;
  store: TrackingStore;
  now?: Date;
}): Promise<TrackingVerification> {
  const now = input.now ?? new Date();
  const at = now.toISOString();
  const normalizedCode = normalizeTrackingCode(input.code);
  const normalizedLast4 = normalizePhoneLast4(input.last4);
  const fallbackCode = (input.code ?? "").trim().toUpperCase().slice(0, 40);
  const logCode = normalizedCode ?? (fallbackCode || "UNKNOWN");

  async function log(ok: boolean): Promise<void> {
    try {
      await input.store.logAttempt({
        trackingCode: logCode,
        ipHash: input.ipHash,
        ok,
        at,
      });
    } catch {
      // Never let logging failures reveal or block the generic response.
    }
  }

  if (!normalizedCode || !normalizedLast4) {
    await log(false);
    return { kind: "generic_failure" };
  }

  const since = new Date(now.getTime() - TRACKING_LOCK_WINDOW_MS).toISOString();
  const recentFailures = await input.store.countRecentFailures(
    normalizedCode,
    since
  );

  if (recentFailures >= TRACKING_MAX_FAILURES) {
    await log(false);
    return { kind: "locked" };
  }

  const order = await input.store.findOrderByCode(normalizedCode);

  if (!order || order.phone_last_4 !== normalizedLast4) {
    await log(false);
    return { kind: "generic_failure" };
  }

  await log(true);

  const [events, photos] = await Promise.all([
    input.store.getStageEvents(order.id),
    input.store.getVisiblePhotos(order.id),
  ]);

  return { kind: "success", order, events, photos };
}

export function delayTrackingFailure(): Promise<void> {
  return new Promise((resolve) =>
    setTimeout(resolve, TRACKING_FAILURE_DELAY_MS)
  );
}
