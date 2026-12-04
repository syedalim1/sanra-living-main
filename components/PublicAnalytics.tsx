"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const GTM_ID = "GTM-PLQWJT6F";
const KEY = "sanra-analytics-consent-v1";
const CHANGE = "sanra-analytics-consent-change";
type Choice = "allow" | "deny" | "unset";
let memoryChoice: Choice = "unset";

function snapshot(): Choice {
  try {
    const value = localStorage.getItem(KEY);
    return value === "allow" || value === "deny" ? value : memoryChoice;
  } catch {
    return memoryChoice;
  }
}
function subscribe(listener: () => void) {
  window.addEventListener(CHANGE, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE, listener);
    window.removeEventListener("storage", listener);
  };
}
function choose(value: Choice) {
  memoryChoice = value;
  try { localStorage.setItem(KEY, value); } catch { /* session only */ }
  window.dispatchEvent(new Event(CHANGE));
}
function serverSnapshot(): Choice { return "unset"; }

function publicPath(path: string | null) {
  return !!path && (
    ["/", "/products", "/sets", "/b2b", "/contact", "/privacy", "/terms"].includes(path) ||
    /^\/(products|sets)\/[A-Za-z0-9_-]+\/?$/.test(path)
  );
}
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
function googleWindow() { return window as AnalyticsWindow; }
function pushEvent(event: Record<string, string>) {
  googleWindow().dataLayer?.push(event);
}
let lastPath = "";

export default function PublicAnalytics() {
  const path = usePathname();
  const choice = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const eligible = publicPath(path);

  useEffect(() => {
    if (!["sanraliving.com", "www.sanraliving.com"].includes(window.location.hostname) || process.env.NODE_ENV !== "production") return;
    const w = googleWindow();
    const loaded = document.getElementById("sanra-gtm");
    if (!eligible || choice !== "allow" || process.env.NEXT_PUBLIC_SANRA_ANALYTICS_ENABLED !== "true") {
      // A loaded third-party script cannot be safely unloaded from a SPA.
      // Reset the document when consent is revoked or a restricted route is entered.
      if (loaded) {
        w.gtag?.("consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
        window.location.reload();
      }
      return;
    }
    if (!loaded) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer?.push(arguments); };
      w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      w.gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: window.location.origin + window.location.pathname });
      w.gtag("js", new Date());
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.id = "sanra-gtm";
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM_ID;
      document.head.appendChild(script);
    }
    if (path && lastPath !== path) {
      lastPath = path;
      pushEvent({ event: "sanra_page_view", page_path: path, page_location: window.location.origin + path });
      if (/^\/(products|sets)\//.test(path)) {
        pushEvent({ event: "sanra_view_item", item_id: path.split("/")[2] });
      }
    }
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.hostname === "wa.me" || url.hostname === "api.whatsapp.com") {
        pushEvent({ event: "sanra_whatsapp_click" });
      }
      // Navigate to non-public pages with a new document rather than retaining GTM.
      if (url.origin === window.location.origin && !publicPath(url.pathname) && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0 && (!anchor.target || anchor.target === "_self")) {
        event.preventDefault();
        event.stopPropagation();
        window.location.assign(url.href);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [path, eligible, choice]);

  if (!eligible || process.env.NEXT_PUBLIC_SANRA_ANALYTICS_ENABLED !== "true") return null;
  if (choice !== "unset") return (
    <div className="bg-white px-4 py-2 text-center text-xs text-neutral-600">
      <button type="button" className="underline" onClick={() => choose(choice === "allow" ? "deny" : "allow")}>
        {choice === "allow" ? "Disable optional analytics" : "Enable optional analytics"}
      </button>
    </div>
  );
  return (
    <aside aria-label="Analytics preferences" className="fixed inset-x-0 bottom-0 z-50 bg-neutral-50 border-t border-neutral-200 p-4 text-sm text-neutral-700 shadow-lg">
      <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
        <p>Allow optional analytics to help SANRA LIVING understand how visitors use our website? <a href="/privacy" className="underline">Privacy policy</a></p>
        <div className="flex gap-2">
          <button type="button" className="rounded border border-neutral-400 px-3 py-2" onClick={() => choose("deny")}>Decline</button>
          <button type="button" className="rounded bg-neutral-900 text-white px-3 py-2" onClick={() => choose("allow")}>Allow analytics</button>
        </div>
      </div>
    </aside>
  );
}
