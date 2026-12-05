const CANONICAL_SITE_URL = "https://www.sanraliving.com";

const rawSiteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || CANONICAL_SITE_URL
).replace(/\/+$/, "");

const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  rawSiteUrl
);

export const SITE_URL = isLocalOrigin ? rawSiteUrl : CANONICAL_SITE_URL;

export const SITE_NAME = "SANRA LIVING";

export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

export function productPath(sku: string): string {
  return `/products/${sku.toLowerCase()}`;
}

export function productUrl(sku: string): string {
  return absoluteUrl(productPath(sku));
}
