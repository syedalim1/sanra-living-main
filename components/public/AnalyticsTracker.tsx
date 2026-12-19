"use client";

import { useEffect } from "react";
import Script from "next/script";
import { captureAttribution, trackEvent } from "@/lib/analytics";

export default function AnalyticsTracker({
  gaId,
  metaPixelId,
}: {
  gaId?: string;
  metaPixelId?: string;
}) {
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
      } else if (href.includes("wa.me") && !anchor.hasAttribute("data-analytics-handled")) {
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

  const safeMetaId =
    metaPixelId && /^[0-9A-Za-z_-]{4,32}$/.test(metaPixelId) ? metaPixelId : undefined;

  if (!gaId && !safeMetaId) return null;

  return (
    <>
      {gaId ? (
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
      ) : null}
      {safeMetaId ? (
        <Script id="sanra-meta-pixel-init" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${safeMetaId}');
fbq('track', 'PageView');`}
        </Script>
      ) : null}
    </>
  );
}
