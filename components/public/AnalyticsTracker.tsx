"use client";

import { useEffect } from "react";
import Script from "next/script";
import { captureAttribution, trackEvent } from "@/lib/analytics";

export default function AnalyticsTracker({ gaId }: { gaId?: string }) {
  useEffect(() => {
    captureAttribution();

    // Privacy-safe delegated click tracking (keeps Server Components pure)
    function onDocumentClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";

      if (href.startsWith("tel:")) {
        trackEvent("call_click", { placement: window.location.pathname });
      } else if (href.startsWith("mailto:")) {
        trackEvent("email_click", { placement: window.location.pathname });
      } else if (href.includes("wa.me")) {
        trackEvent("whatsapp_click", { placement: window.location.pathname });
      } else if (href.includes("company-profile")) {
        trackEvent("company_profile_download", { placement: window.location.pathname });
      } else if (href.includes("project-brief-checklist")) {
        trackEvent("catalog_download", { document: "architect_project_brief_checklist" });
      } else if (href.includes("#factory-visit")) {
        trackEvent("factory_visit_requested", { placement: window.location.pathname });
      }
    }

    document.addEventListener("click", onDocumentClick, { passive: true });
    return () => document.removeEventListener("click", onDocumentClick);
  }, []);

  if (!gaId) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
        strategy="afterInteractive"
      />
      <Script id="sanra-ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}', { anonymize_ip: true });`}
      </Script>
    </>
  );
}
