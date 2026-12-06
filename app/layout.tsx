import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/seo/structuredData";
import AnalyticsTracker from "@/components/public/AnalyticsTracker";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const HOME_TITLE =
  "SANRA LIVING | Indian Make Steel Industries | Steel Furniture Manufacturer, Coimbatore";
const HOME_DESCRIPTION =
  "Factory-direct Stainless Steel and Mild Steel chairs, granite & wood top dining tables, and commercial furniture manufactured by Indian Make Steel Industries at K-6 SIDCO Industrial Estate, Coimbatore.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  icons: {
    icon: [
      { url: "/icons/icon.svg?v=2", type: "image/svg+xml" },
      { url: "/icons/icon-16x16.png?v=2", sizes: "16x16", type: "image/png" },
      { url: "/icons/icon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-48x48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-96x96.png?v=2", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192x192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico?v=2", type: "image/x-icon" }],
    apple: [
      { url: "/icons/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.webmanifest",
  ...(process.env.VERCEL_ENV === "preview"
    ? { robots: { index: false, follow: false } }
    : {}),
  keywords: [
    "MS steel furniture Coimbatore",
    "SS steel furniture Tamil Nadu",
    "steel chairs Coimbatore",
    "steel dining tables",
    "granite top dining tables",
    "steel dining sets",
    "SIDCO Coimbatore furniture factory",
    "factory direct furniture India",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "SANRA LIVING factory-direct MS and SS steel furniture in SIDCO Coimbatore, Tamil Nadu",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ["/og-default.png"],
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GSC_VERIFICATION ||
      "9X-EZn2twMUIDo4eh8IfxZRUuoNWBRmSPXvQWHP9MGI",
    ...(process.env.NEXT_PUBLIC_BING_VERIFICATION
      ? {
          other: {
            "msvalidate.01": process.env.NEXT_PUBLIC_BING_VERIFICATION,
          },
        }
      : {}),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const orgJsonLd = buildOrganizationJsonLd();
  const webSiteJsonLd = buildWebSiteJsonLd();
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim() || undefined;

  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white text-[#111111]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(webSiteJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <AnalyticsTracker gaId={gaId} />
        {children}
      </body>
    </html>
  );
}
