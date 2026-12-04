"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { captureAttribution } from "@/lib/analytics";

const GTM_ID = "GTM-PLQWJT6F";
const CONSENT_KEY = "sanra-analytics-consent-v1";
const CHANGE = "sanra-analytics-preference-change";
type Choice = "allow" | "deny" | "unset";

function isPublicPage(path: string | null): boolean {
  return !!path && (
    ["/", "/products", "/sets", "/projects", "/b2b", "/contact", "/privacy", "/terms"].includes(path) ||
    /^\/(products|sets|projects|collections|industries)\/[a-zA-Z0-9_-]+\/?$/.test(path)
  );
}

function getChoice(): Choice {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "allow" || value === "deny" ? value : "unset";
  } catch {
    return "unset";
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
function serverChoice(): Choice { return "unset"; }
function setChoice(choice: Choice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
    window.dispatchEvent(new Event(CHANGE));
  } catch { /* fail closed */ }
}

export default function AnalyticsTracker(_props: { gaId?: string }) {
  return <Suspense fallback={null}><PublicTracker /></Suspense>;
}

function PublicTracker() {
  const path = usePathname();
  const choice = useSyncExternalStore(subscribe, getChoice, serverChoice);
  const eligible = isPublicPage(path);
  const enabled = process.env.NEXT_PUBLIC_SANRA_ANALYTICS_ENABLED === "true";

  useEffect(() => {
    if (eligible) captureAttribution();
  }, [eligible]);

  useEffect(() => {
    if (!enabled || !["sanraliving.com", "www.sanraliving.com"].includes(window.location.hostname)) return;
    const loaded = document.getElementById("sanra-gtm");
    if (!eligible || choice !== "allow") {
      if (loaded) {
        window.gtag?.("consent", "update", {
          analytics_storage: "denied", ad_storage: "denied",
          ad_user_data: "denied", ad_personalization: "denied",
        });
        window.location.reload();
      }
      return;
    }
    if (!loaded) {
      const dataLayer = (window.dataLayer ??= []);
      window.gtag = function () { dataLayer.push(arguments); };
      window.gtag("consent", "default", {
        analytics_storage: "granted", ad_storage: "denied",
        ad_user_data: "denied", ad_personalization: "denied",
      });
      window.gtag("set", {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: window.location.origin + window.location.pathname,
      });
      dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.id = "sanra-gtm";
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM_ID;
      document.head.appendChild(script);
    }
    const protectNavigation = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && !isPublicPage(url.pathname) &&
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
        event.button === 0 && (!anchor.target || anchor.target === "_self")) {
        event.preventDefault();
        event.stopPropagation();
        window.location.assign(url.href);
      }
    };
    document.addEventListener("click", protectNavigation, true);
    return () => document.removeEventListener("click", protectNavigation, true);
  }, [eligible, choice, enabled]);

  if (!eligible || !enabled) return null;
  if (choice !== "unset") return (
    <button type="button" onClick={() => setChoice(choice === "allow" ? "deny" : "allow")}
      className="fixed bottom-2 left-2 z-40 rounded border border-neutral-200 bg-white px-2 py-1 text-[10px] text-neutral-600">
      {choice === "allow" ? "Disable analytics" : "Enable analytics"}
    </button>
  );
  return (
    <aside aria-label="Optional analytics preferences"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-neutral-200 bg-white p-3 text-sm text-neutral-700 shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p>Allow optional website analytics? <a className="underline" href="/privacy">Privacy policy</a></p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setChoice("deny")} className="rounded border border-neutral-400 px-3 py-2">Decline</button>
          <button type="button" onClick={() => setChoice("allow")} className="rounded bg-neutral-900 px-3 py-2 text-white">Allow analytics</button>
        </div>
      </div>
    </aside>
  );
}
