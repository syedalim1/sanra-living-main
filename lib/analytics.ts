export type AnalyticsEventName =
  | "page_view"
  | "view_item"
  | "select_variant"
  | "add_to_enquiry_list"
  | "add_to_cart"
  | "product_enquiry"
  | "whatsapp_click"
  | "quote_submit"
  | "generate_lead"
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

export interface AnalyticsItem {
  item_id: string;
  item_name?: string;
  item_category?: string;
  item_variant?: string;
  quantity?: number;
  price?: number;
}

export type AnalyticsParams = Record<
  string,
  string | number | boolean | AnalyticsItem[] | undefined
>;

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

export function isValidGa4MeasurementId(id: string | undefined): id is string {
  return Boolean(id && /^G-[A-Z0-9]{6,15}$/i.test(id.trim()));
}

export function isPrivateTrackingPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/track" ||
    pathname.startsWith("/track/")
  );
}

export function isGaDebugEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("ga_debug") === "1" || params.get("debug_mode") === "1";
  } catch {
    return false;
  }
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
      landing_page: hasIncomingCampaign
        ? window.location.pathname
        : existing?.landing_page || window.location.pathname,
    };
    window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(data));
    return data;
  } catch {
    return null;
  }
}

function resolveMetaPixelEvent(
  eventName: AnalyticsEventName
): { method: "track" | "trackCustom"; name: string } | null {
  switch (eventName) {
    case "page_view":
      // Handled explicitly once per route by AnalyticsTracker
      return null;
    case "view_item":
      return { method: "track", name: "ViewContent" };
    case "add_to_enquiry_list":
    case "add_to_cart":
      return { method: "track", name: "AddToCart" };
    case "whatsapp_click":
    case "quote_submit":
    case "generate_lead":
    case "product_enquiry":
    case "project_enquiry_submitted":
    case "architect_partnership_enquiry":
      return { method: "track", name: "Lead" };
    default:
      return { method: "trackCustom", name: eventName };
  }
}

function resolveGa4StandardAlias(eventName: AnalyticsEventName): AnalyticsEventName | null {
  switch (eventName) {
    case "add_to_enquiry_list":
      return "add_to_cart";
    case "quote_submit":
    case "project_enquiry_submitted":
    case "architect_partnership_enquiry":
      return "generate_lead";
    default:
      return null;
  }
}

function dispatchGtag(command: "event" | "config", name: string, payload: AnalyticsParams): void {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    window.gtag(command, name, payload);
    return;
  }
  // If GA4 script is marked active but not hydrated yet, queue via standard gtag Arguments format.
  if (
    typeof document !== "undefined" &&
    document.documentElement.dataset.sanraGa4 === "true"
  ) {
    window.dataLayer = window.dataLayer || [];
    const enqueue = function () {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    } as (...args: unknown[]) => void;
    enqueue(command, name, payload);
  }
}

export function trackPageView(pathWithQuery: string): void {
  if (typeof window === "undefined") return;
  if (isPrivateTrackingPath(window.location.pathname)) return;
  try {
    const attr = captureAttribution();
    const debugMode = isGaDebugEnabled();
    const payload: AnalyticsParams = {
      page_path: pathWithQuery,
      page_location: window.location.href,
      page_title: document.title,
      ...(attr?.utm_source ? { utm_source: attr.utm_source } : {}),
      ...(attr?.utm_medium ? { utm_medium: attr.utm_medium } : {}),
      ...(attr?.utm_campaign ? { utm_campaign: attr.utm_campaign } : {}),
      ...(attr?.utm_term ? { utm_term: attr.utm_term } : {}),
      ...(attr?.utm_content ? { utm_content: attr.utm_content } : {}),
      ...(attr?.fbclid ? { fbclid: attr.fbclid } : {}),
      ...(debugMode ? { debug_mode: true } : {}),
    };
    dispatchGtag("event", "page_view", payload);
    if (typeof window.fbq === "function") {
      window.fbq("track", "PageView");
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Sends a privacy-safe analytics event to GA4 and Meta Pixel if configured.
 * Emits standard GA4 recommended aliases (`add_to_cart`, `generate_lead`) alongside
 * existing custom event names without duplicating Meta Pixel events.
 * Never transmits PII, contact details, manufacturing costs, or drawing filenames.
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  params?: AnalyticsParams
): void {
  if (typeof window === "undefined") return;
  if (isPrivateTrackingPath(window.location.pathname)) return;
  try {
    const attr = captureAttribution();
    const debugMode = isGaDebugEnabled();
    const enriched: AnalyticsParams = {
      ...params,
      ...(attr?.utm_source ? { utm_source: attr.utm_source } : {}),
      ...(attr?.utm_medium ? { utm_medium: attr.utm_medium } : {}),
      ...(attr?.utm_campaign ? { utm_campaign: attr.utm_campaign } : {}),
      ...(attr?.utm_term ? { utm_term: attr.utm_term } : {}),
      ...(attr?.utm_content ? { utm_content: attr.utm_content } : {}),
      ...(attr?.fbclid ? { fbclid: attr.fbclid } : {}),
      ...(attr?.landing_page ? { landing_page: attr.landing_page } : {}),
      ...(debugMode ? { debug_mode: true } : {}),
    };

    dispatchGtag("event", eventName, enriched);

    const standardAlias = resolveGa4StandardAlias(eventName);
    if (standardAlias) {
      const aliasPayload: AnalyticsParams =
        standardAlias === "generate_lead"
          ? {
              currency: "INR",
              lead_source: eventName,
              ...enriched,
            }
          : {
              currency: "INR",
              ...enriched,
            };
      dispatchGtag("event", standardAlias, aliasPayload);
    }

    if (typeof window.fbq === "function") {
      const meta = resolveMetaPixelEvent(eventName);
      if (meta) {
        window.fbq(meta.method, meta.name, enriched);
      }
    }
  } catch {
    // Non-fatal
  }
}
