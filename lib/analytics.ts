export type AnalyticsEventName =
  | "view_item"
  | "select_variant"
  | "add_to_enquiry_list"
  | "product_enquiry"
  | "whatsapp_click"
  | "quote_submit"
  | "pdf_quote_download"
  | "call_click"
  | "email_click"
  | "sample_request"
  | "catalog_download"
  | "company_profile_download"
  | "directions_click"
  | "project_enquiry_started"
  | "project_enquiry_submitted"
  | "architect_partnership_enquiry"
  | "service_viewed"
  | "project_viewed"
  | "factory_visit_requested";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

const ATTRIBUTION_KEY = "sanra_utm_attribution";

export interface AttributionData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  fbclid?: string;
  referrer?: string;
  landing_page?: string;
}

export function captureAttribution(): AttributionData | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const incomingUtmSource = params.get("utm_source") || undefined;
    const incomingUtmMedium = params.get("utm_medium") || undefined;
    const incomingUtmCampaign = params.get("utm_campaign") || undefined;
    const incomingUtmTerm = params.get("utm_term") || undefined;
    const incomingUtmContent = params.get("utm_content") || undefined;
    const incomingFbclid = params.get("fbclid") || undefined;
    const hasIncomingCampaign = Boolean(
      incomingUtmSource ||
        incomingUtmMedium ||
        incomingUtmCampaign ||
        incomingUtmTerm ||
        incomingUtmContent ||
        incomingFbclid
    );

    const existingRaw = window.sessionStorage.getItem(ATTRIBUTION_KEY);
    if (existingRaw && !hasIncomingCampaign) {
      return JSON.parse(existingRaw) as AttributionData;
    }

    const existing = existingRaw ? (JSON.parse(existingRaw) as AttributionData) : undefined;
    const data: AttributionData = {
      utm_source: incomingUtmSource ?? existing?.utm_source,
      utm_medium: incomingUtmMedium ?? existing?.utm_medium,
      utm_campaign: incomingUtmCampaign ?? existing?.utm_campaign,
      utm_term: incomingUtmTerm ?? existing?.utm_term,
      utm_content: incomingUtmContent ?? existing?.utm_content,
      fbclid: incomingFbclid ?? existing?.fbclid,
      referrer: existing?.referrer || document.referrer || undefined,
      landing_page: hasIncomingCampaign ? window.location.pathname : existing?.landing_page || window.location.pathname,
    };
    window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(data));
    return data;
  } catch {
    return null;
  }
}

function resolveMetaPixelEvent(
  eventName: AnalyticsEventName
): { method: "track" | "trackCustom"; name: string } {
  switch (eventName) {
    case "view_item":
      return { method: "track", name: "ViewContent" };
    case "add_to_enquiry_list":
      return { method: "track", name: "AddToCart" };
    case "whatsapp_click":
    case "quote_submit":
    case "product_enquiry":
    case "project_enquiry_submitted":
    case "architect_partnership_enquiry":
      return { method: "track", name: "Lead" };
    default:
      return { method: "trackCustom", name: eventName };
  }
}

/**
 * Sends a privacy-safe analytics event to GA4 and Meta Pixel if configured.
 * Never transmits PII, contact details, manufacturing costs, or drawing filenames.
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (typeof window === "undefined") return;
  try {
    const attr = captureAttribution();
    const enriched = {
      ...params,
      ...(attr?.utm_source ? { utm_source: attr.utm_source } : {}),
      ...(attr?.utm_medium ? { utm_medium: attr.utm_medium } : {}),
      ...(attr?.utm_campaign ? { utm_campaign: attr.utm_campaign } : {}),
      ...(attr?.landing_page ? { landing_page: attr.landing_page } : {}),
    };
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, enriched);
    }
    if (typeof window.fbq === "function") {
      const meta = resolveMetaPixelEvent(eventName);
      window.fbq(meta.method, meta.name, enriched);
    }
  } catch {
    // Non-fatal
  }
}
