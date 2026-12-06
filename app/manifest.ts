import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SANRA LIVING — Indian Make Steel Industries",
    short_name: "SANRA LIVING",
    description:
      "Factory-direct Stainless Steel and Mild Steel chairs, granite & wood top dining tables, and commercial furniture from SIDCO Coimbatore.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#111111",
    icons: [
      {
        src: "/icons/icon-192x192.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg?v=2",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
