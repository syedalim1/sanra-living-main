// Only fixed event names; never include form content, links or customer IDs.
export type StorefrontEvent = "sanra_whatsapp_click" | "sanra_quote_download" | "sanra_generate_lead" | "sanra_cad_download";
export function trackStorefrontEvent(event: StorefrontEvent): void {
  if (typeof window === "undefined" || process.env.NEXT_PUBLIC_SANRA_ANALYTICS_ENABLED !== "true") return;
  if (!["sanraliving.com", "www.sanraliving.com"].includes(window.location.hostname)) return;
  const path = window.location.pathname;
  if (!["/", "/products", "/sets", "/b2b", "/contact"].includes(path) && !/^\/(products|sets)\/[A-Za-z0-9_-]+\/?$/.test(path)) return;
  try {
    if (localStorage.getItem("sanra-analytics-consent-v1") !== "allow" || !document.getElementById("sanra-gtm")) return;
    (window as Window & { dataLayer?: unknown[] }).dataLayer?.push({ event });
  } catch { /* Analytics must never interfere with customer actions. */ }
}
