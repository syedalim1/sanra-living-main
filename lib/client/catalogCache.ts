"use client";

import type { CatalogProduct } from "@/lib/catalog/filterCatalog";
import {
  configQuantityBracketKey,
  evaluatePublicScheduleAtQuantity,
  type PublicVariantPriceSchedule,
} from "@/lib/pricing/publicSchedule";

export interface CachedVariantPrice {
  variant_id: string;
  variant_code: string;
  quantity: number;
  unit_price: number | null;
  total_price: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  gst_rate: number | null;
  gst_amount: number | null;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  lead_time_days: number | null;
  requires_quote: boolean;
  quote_reason: string | null;
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
  revision?: string;
}

export const CACHE_CONFIG = {
  catalogFreshMs: 60_000,
  catalogMaxAgeMs: 5 * 60_000,
  priceFreshMs: 60_000,
  priceMaxAgeMs: 5 * 60_000,
};

const CATALOG_STORAGE_KEY = "sanra_public_catalog_v2";
const CATALOG_NAV_STORAGE_KEY = "sanra_catalog_nav_v1";
const PRICE_STORAGE_PREFIX = "sanra_vp_v2:";
const SCHEDULE_STORAGE_PREFIX = "sanra_sched_v1:";

let activeRevision = "v1";

const memoryCatalog = {
  entry: null as CacheEntry<CatalogProduct[]> | null,
};
const memoryPrices = new Map<string, CacheEntry<CachedVariantPrice>>();
const memorySchedules = new Map<string, PublicVariantPriceSchedule>();
const memoryConfigPrices = new Map<string, CacheEntry<unknown>>();
const memoryConfigBrackets = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function setCatalogCacheRevision(revision: string | undefined): void {
  if (!revision || revision === activeRevision) return;
  activeRevision = revision;
}

export function getCatalogCacheRevision(): string {
  return activeRevision;
}

/**
 * Deterministic key serializer: sorts object keys recursively so identical
 * configurator payloads produce identical normalized cache keys.
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

function readSession<T>(key: string): CacheEntry<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.fetchedAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function readSessionRaw<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSession<T>(key: string, entry: T): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveCatalogNavigationState(url: string, scrollY: number): void {
  writeSession(CATALOG_NAV_STORAGE_KEY, { url, scrollY, savedAt: Date.now() });
}

export function readCatalogNavigationState(): {
  url: string;
  scrollY: number;
} | null {
  const saved = readSessionRaw<{ url?: string; scrollY?: number; savedAt?: number }>(
    CATALOG_NAV_STORAGE_KEY
  );
  if (!saved || typeof saved.url !== "string" || typeof saved.scrollY !== "number") {
    return null;
  }
  if (typeof saved.savedAt === "number" && Date.now() - saved.savedAt > 30 * 60_000) {
    return null;
  }
  return { url: saved.url, scrollY: saved.scrollY };
}

export function seedClientCatalogCache(
  products: CatalogProduct[],
  revision?: string
): void {
  // Never store oversized 1,000–10,000 catalogs in sessionStorage quota.
  if (!products.length || products.length > 250) return;
  if (revision) setCatalogCacheRevision(revision);
  const entry: CacheEntry<CatalogProduct[]> = {
    value: products,
    fetchedAt: Date.now(),
    revision: activeRevision,
  };
  memoryCatalog.entry = entry;
  writeSession(CATALOG_STORAGE_KEY, entry);
}

export function getClientCatalogCache(): {
  products: CatalogProduct[] | null;
  isStale: boolean;
} {
  const now = Date.now();
  const entry =
    memoryCatalog.entry ?? readSession<CatalogProduct[]>(CATALOG_STORAGE_KEY);
  if (!entry) return { products: null, isStale: true };
  if (entry.revision && entry.revision !== activeRevision) {
    return { products: null, isStale: true };
  }
  memoryCatalog.entry = entry;
  const age = now - entry.fetchedAt;
  if (age > CACHE_CONFIG.catalogMaxAgeMs) {
    return { products: null, isStale: true };
  }
  return {
    products: entry.value,
    isStale: age > CACHE_CONFIG.catalogFreshMs,
  };
}

export async function refreshClientCatalog(): Promise<CatalogProduct[] | null> {
  const dedupeKey = `catalog:refresh:${activeRevision}`;
  const existing = inFlightRequests.get(dedupeKey) as
    | Promise<CatalogProduct[] | null>
    | undefined;
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch("/api/catalog", { method: "GET" });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        products?: CatalogProduct[];
        totalCount?: number;
        hasMore?: boolean;
        revision?: string;
      };
      if (Array.isArray(json.products)) {
        if (!json.hasMore && json.products.length <= 250) {
          seedClientCatalogCache(json.products, json.revision);
        }
        return json.products;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(dedupeKey);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  return promise;
}

export function variantScheduleCacheKey(
  variantId: string,
  revision = activeRevision
): string {
  return `${revision}:${variantId}:INR`;
}

export function seedVariantScheduleCache(
  schedules: Record<string, PublicVariantPriceSchedule>,
  revision?: string
): void {
  if (revision) setCatalogCacheRevision(revision);
  for (const [variantId, schedule] of Object.entries(schedules)) {
    if (!schedule) continue;
    const rev = schedule.revision || activeRevision;
    const key = variantScheduleCacheKey(variantId, rev);
    memorySchedules.set(key, schedule);
    writeSession(`${SCHEDULE_STORAGE_PREFIX}${key}`, schedule);
  }
}

export function getCachedVariantSchedules(
  variantIds: string[],
  nowMs = Date.now()
): {
  cached: Record<string, PublicVariantPriceSchedule>;
  missing: string[];
  stale: string[];
} {
  const cached: Record<string, PublicVariantPriceSchedule> = {};
  const missing: string[] = [];
  const stale: string[] = [];

  for (const id of variantIds) {
    const key = variantScheduleCacheKey(id);
    const sched =
      memorySchedules.get(key) ??
      readSessionRaw<PublicVariantPriceSchedule>(`${SCHEDULE_STORAGE_PREFIX}${key}`);
    if (!sched || (sched.revision && sched.revision !== activeRevision)) {
      missing.push(id);
      continue;
    }
    if (nowMs > sched.expires_at) {
      missing.push(id);
      continue;
    }
    memorySchedules.set(key, sched);
    cached[id] = sched;
    if (sched.expires_at - nowMs < CACHE_CONFIG.priceMaxAgeMs - CACHE_CONFIG.priceFreshMs) {
      stale.push(id);
    }
  }

  return { cached, missing, stale };
}

/**
 * Evaluates a variant at any quantity 1..10,000 from cached schedule first,
 * falling back to cached point-in-time variant price.
 */
export function evaluateCachedVariantPrice(
  variantId: string,
  quantity: number,
  nowMs = Date.now()
): CachedVariantPrice | null {
  const { cached } = getCachedVariantSchedules([variantId], nowMs);
  const sched = cached[variantId];
  if (sched) {
    const evaluated = evaluatePublicScheduleAtQuantity(sched, quantity, nowMs);
    if (evaluated) return evaluated;
  }
  const point = getCachedVariantPrices([variantId], quantity).cached[variantId];
  return point ?? null;
}

/**
 * Normalized cache key accounting for pricing revision, variant (material, build,
 * surface, size), quantity tier, and INR currency.
 */
export function variantPriceCacheKey(
  variantId: string,
  quantity: number,
  revision = activeRevision
): string {
  return `${revision}:${variantId}:${quantity}:INR`;
}

export function seedVariantPriceCache(
  prices: Record<string, CachedVariantPrice>,
  quantity: number,
  revision = activeRevision
): void {
  if (revision) setCatalogCacheRevision(revision);
  const now = Date.now();
  for (const [variantId, value] of Object.entries(prices)) {
    if (!value) continue;
    const effectiveQty = value.quantity || quantity;
    const key = variantPriceCacheKey(variantId, effectiveQty, activeRevision);
    const entry: CacheEntry<CachedVariantPrice> = {
      value,
      fetchedAt: now,
      revision: activeRevision,
    };
    memoryPrices.set(key, entry);
    writeSession(`${PRICE_STORAGE_PREFIX}${key}`, entry);
  }
}

export function getCachedVariantPrices(
  variantIds: string[],
  quantity: number
): {
  cached: Record<string, CachedVariantPrice>;
  missing: string[];
  stale: string[];
} {
  const now = Date.now();
  const cached: Record<string, CachedVariantPrice> = {};
  const missing: string[] = [];
  const stale: string[] = [];

  for (const id of variantIds) {
    const schedHit = getCachedVariantSchedules([id], now).cached[id];
    if (schedHit) {
      const evaluated = evaluatePublicScheduleAtQuantity(schedHit, quantity, now);
      if (evaluated) {
        cached[id] = evaluated;
        if (schedHit.expires_at - now < CACHE_CONFIG.priceMaxAgeMs - CACHE_CONFIG.priceFreshMs) {
          stale.push(id);
        }
        continue;
      }
    }

    const key = variantPriceCacheKey(id, quantity);
    const entry =
      memoryPrices.get(key) ??
      readSession<CachedVariantPrice>(`${PRICE_STORAGE_PREFIX}${key}`);
    if (!entry || entry.value.quantity !== quantity) {
      missing.push(id);
      continue;
    }
    memoryPrices.set(key, entry);
    const age = now - entry.fetchedAt;
    if (age > CACHE_CONFIG.priceMaxAgeMs) {
      missing.push(id);
      continue;
    }
    cached[id] = entry.value;
    if (age > CACHE_CONFIG.priceFreshMs) {
      stale.push(id);
    }
  }

  return { cached, missing, stale };
}

/**
 * Fetches variant prices & quantity schedules in a single batched request with
 * in-flight deduplication and optional bounded sibling prefetching (max 30 variants).
 */
export async function fetchBatchVariantPricesCached(
  variantIds: string[],
  quantity: number,
  prefetchVariantIds: string[] = [],
  options?: { forceRefresh?: boolean }
): Promise<Record<string, CachedVariantPrice>> {
  const uniqueIds = [...new Set(variantIds.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const { cached, missing } = getCachedVariantPrices(uniqueIds, quantity);
  const targets = options?.forceRefresh ? uniqueIds : missing;
  if (targets.length === 0) {
    return cached;
  }

  const prefetchMissing = prefetchVariantIds.length
    ? getCachedVariantPrices(
        [...new Set(prefetchVariantIds.filter(Boolean))],
        quantity
      ).missing
    : [];

  const batchIds = [...new Set([...targets, ...prefetchMissing])]
    .sort()
    .slice(0, 30);

  const dedupeKey = `vp:${activeRevision}:${quantity}:${options?.forceRefresh ? "r:" : ""}${batchIds.join(",")}`;
  const existing = inFlightRequests.get(dedupeKey) as
    | Promise<Record<string, CachedVariantPrice>>
    | undefined;

  if (existing) {
    const fetched = await existing;
    const filtered: Record<string, CachedVariantPrice> = { ...cached };
    for (const id of uniqueIds) {
      if (fetched[id]) filtered[id] = fetched[id];
    }
    return filtered;
  }

  const promise = (async (): Promise<Record<string, CachedVariantPrice>> => {
    try {
      const res = await fetch("/api/price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variant_ids: batchIds,
          quantity,
        }),
      });
      if (!res.ok) return {};
      const json = (await res.json()) as {
        prices?: Record<string, CachedVariantPrice>;
        schedules?: Record<string, PublicVariantPriceSchedule>;
        revision?: string;
      };
      if (json.schedules) {
        seedVariantScheduleCache(json.schedules, json.revision);
      }
      const prices = json.prices ?? {};
      seedVariantPriceCache(prices, quantity, json.revision);
      return prices;
    } catch {
      return {};
    } finally {
      inFlightRequests.delete(dedupeKey);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  const fetched = await promise;
  const result: Record<string, CachedVariantPrice> = { ...cached };
  for (const id of uniqueIds) {
    if (fetched[id]) result[id] = fetched[id];
  }
  return result;
}

function bracketCacheKey(
  namespace: string,
  payload: Record<string, unknown>
): string {
  const { quantity, ...rest } = payload;
  const q = typeof quantity === "number" ? quantity : 1;
  const bracket = namespace === "set" ? "ALL" : configQuantityBracketKey(q);
  return `${activeRevision}:${namespace}:b:${bracket}:${stableStringify(rest)}:INR`;
}

export function seedConfigPriceCache<
  T extends {
    unit_price?: number;
    total_price?: number;
    requires_quote?: boolean;
    min_qty?: number | null;
    special_quote_qty?: number | null;
  },
>(
  namespace: string,
  payload: Record<string, unknown>,
  value: T,
  revision?: string
): void {
  if (revision && revision !== activeRevision) {
    setCatalogCacheRevision(revision);
  }
  const fullKey = `${activeRevision}:${namespace}:${stableStringify(payload)}:INR`;
  const ts = Date.now();
  memoryConfigPrices.set(fullKey, {
    value,
    fetchedAt: ts,
    revision: activeRevision,
  });
  memoryConfigBrackets.set(bracketCacheKey(namespace, payload), {
    value,
    fetchedAt: ts,
    revision: activeRevision,
  });
}

export function getCachedConfigPrice<
  T extends {
    unit_price?: number;
    total_price?: number;
    requires_quote?: boolean;
    min_qty?: number | null;
    special_quote_qty?: number | null;
  },
>(
  namespace: string,
  payload: Record<string, unknown>
): T | null {
  const fullKey = `${activeRevision}:${namespace}:${stableStringify(payload)}:INR`;
  const now = Date.now();
  const exact = memoryConfigPrices.get(fullKey);
  if (exact && now - exact.fetchedAt <= CACHE_CONFIG.priceMaxAgeMs) {
    return exact.value as T;
  }

  // Bracket reuse: when unit_price for the current quantity bracket (1-3, 4-9, 10-49)
  // is already cached, scale total_price = unit_price * quantity locally with zero API calls.
  const bKey = bracketCacheKey(namespace, payload);
  const bEntry = memoryConfigBrackets.get(bKey);
  if (bEntry && now - bEntry.fetchedAt <= CACHE_CONFIG.priceMaxAgeMs) {
    const base = bEntry.value as T;
    const qty = typeof payload.quantity === "number" ? payload.quantity : 1;
    if (namespace === "set") {
      if (qty >= 50) return null;
      if (base.special_quote_qty != null && qty >= base.special_quote_qty) {
        return {
          ...base,
          unit_price: 0,
          total_price: 0,
          requires_quote: true,
        };
      }
      if (base.min_qty != null && qty < base.min_qty) {
        return null;
      }
    }
    if (!base.requires_quote && typeof base.unit_price === "number") {
      return {
        ...base,
        total_price: Math.round(base.unit_price * qty),
      };
    }
    if (base.requires_quote) return base;
  }

  return null;
}

/**
 * Shared cache + in-flight deduplication + bracket-level local quantity scaling
 * for TableConfigurator, TypeConfigurator, and SetConfigurator price requests.
 */
export async function fetchConfigPriceCached<
  T extends { unit_price?: number; total_price?: number; requires_quote?: boolean },
>(
  namespace: string,
  payload: Record<string, unknown>,
  signal?: AbortSignal,
  endpoint = "/api/price"
): Promise<T | null> {
  const fullKey = `${activeRevision}:${namespace}:${stableStringify(payload)}:INR`;
  const now = Date.now();
  const entry = memoryConfigPrices.get(fullKey);
  if (entry && now - entry.fetchedAt <= CACHE_CONFIG.priceFreshMs) {
    return entry.value as T;
  }

  const dedupeKey = `cfg:${endpoint}:${fullKey}`;
  const existing = inFlightRequests.get(dedupeKey) as
    | Promise<T | null>
    | undefined;
  if (existing) return existing;

  const promise = (async (): Promise<T | null> => {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as T;
      const ts = Date.now();
      memoryConfigPrices.set(fullKey, {
        value: json,
        fetchedAt: ts,
        revision: activeRevision,
      });
      memoryConfigBrackets.set(bracketCacheKey(namespace, payload), {
        value: json,
        fetchedAt: ts,
        revision: activeRevision,
      });
      return json;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(dedupeKey);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  return promise;
}
