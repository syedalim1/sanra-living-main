"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import {
  captureAttribution,
  isPrivateTrackingPath,
  isValidGa4MeasurementId,
  trackEvent,
  trackPageView,
} from "@/lib/analytics";

function RoutePageViewTracker({
  gaEnabled,
  metaEnabled,
}: {
  gaEnabled: boolean;
  metaEnabled: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (!pathname || isPrivateTrackingPath(pathname)) return;
    const qs = searchParams?.toString() ?? "";
    const fullPath = qs ? `${pathname}?${qs}` : pathname;
    if (lastTrackedRef.current === fullPath) return;
    lastTrackedRef.current = fullPath;

    captureAttribution();
    if (gaEnabled || metaEnabled) {
      trackPageView(fullPath);
    }
  }, [pathname, searchParams, gaEnabled, metaEnabled]);

  return null;
}

export default function AnalyticsTracker({
  gaId,
  metaPixelId,
}: {
  gaId?: string;
  metaPixelId?: string;
}) {
  const pathname = usePathname();
  const isPrivateRoute = isPrivateTrackingPath(pathname);

  const safeGaId = isValidGa4MeasurementId(gaId) ? gaId.trim() : undefined;
  const safeMetaId =
    metaPixelId && /^[0-9A-Za-z_-]{4,32}$/.test(metaPixelId.trim())
      ? metaPixelId.trim()
      : undefined;

  useEffect(() => {
    if (safeGaId && !isPrivateRoute) {
      document.documentElement.dataset.sanraGa4 = "true";
    } else {
      delete document.documentElement.dataset.sanraGa4;
    }
  }, [safeGaId, isPrivateRoute]);

  useEffect(() => {
    if (isPrivateRoute) return;
    captureAttribution();

    // Privacy-safe delegated click tracking (keeps Server Components pure)
    function onDocumentClick(event: MouseEvent) {
      if (isPrivateTrackingPath(window.location.pathname)) return;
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
  }, [isPrivateRoute]);

  if (isPrivateRoute || (!safeGaId && !safeMetaId)) return null;

  return (
    <>
      {safeGaId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(safeGaId)}`}
            strategy="afterInteractive"
          />
          <Script id="sanra-ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = window.gtag || gtag;
var _dbg = /[?&](ga_debug|debug_mode)=1/.test(window.location.search);
gtag('js', new Date());
gtag('config', '${safeGaId}', { anonymize_ip: true, send_page_view: false, debug_mode: _dbg });`}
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
fbq('init', '${safeMetaId}');`}
        </Script>
      ) : null}
      <Suspense fallback={null}>
        <RoutePageViewTracker
          gaEnabled={Boolean(safeGaId)}
          metaEnabled={Boolean(safeMetaId)}
        />
      </Suspense>
    </>
  );
}
