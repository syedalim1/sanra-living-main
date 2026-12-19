import { describe, expect, it, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  filterAndSortCatalog,
  type CatalogProduct,
} from "@/lib/catalog/filterCatalog";
import {
  CACHE_CONFIG,
  evaluateCachedVariantPrice,
  fetchBatchVariantPricesCached,
  fetchConfigPriceCached,
  getCachedConfigPrice,
  getCachedVariantPrices,
  getCachedVariantSchedules,
  seedConfigPriceCache,
  seedVariantPriceCache,
  seedVariantScheduleCache,
  setCatalogCacheRevision,
  stableStringify,
  variantPriceCacheKey,
  type CachedVariantPrice,
} from "@/lib/client/catalogCache";
import {
  evaluatePublicScheduleAtQuantity,
  type PublicVariantPriceSchedule,
} from "@/lib/pricing/publicSchedule";
import {
  buildVariantPriceSchedule,
  evaluateVariantPricing,
} from "@/lib/pricing/variantPricingEngine";
import type {
  PrivateBulkRule,
  PrivatePricingProfile,
  PrivatePricingTier,
  PrivateVariantPricing,
} from "@/lib/variants/types";
import robots from "@/app/robots";
import {
  buildItemListJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
} from "@/lib/seo/structuredData";
import { SITE_URL } from "@/lib/site";

const SAMPLE_CATALOG: CatalogProduct[] = [
  {
    id: "p1",
    sku: "IMS-CF-42",
    name: "Commercial Cafe Table",
    category: "SS & MS Tables",
    product_type: "TABLE",
    base_length_ft: 4,
    base_width_ft: 2,
    main_image_url: "/images/cat-dining-tables.svg",
    from_price: 3199,
    use_cases: ["CAFE"],
    material_tags: ["MS", "WOOD"],
    available_materials: ["MS", "SS"],
    surface_codes: ["RUBBERWOOD"],
  },
  {
    id: "p2",
    sku: "IMS-SS-CT",
    name: "SS Canteen Table",
    category: "SS & MS Tables",
    product_type: "SS_UNIT",
    base_length_ft: 4,
    base_width_ft: 2,
    main_image_url: "/images/placeholder-ss.svg",
    from_price: 6899,
    use_cases: ["CANTEEN"],
    material_tags: ["SS"],
    available_materials: ["SS"],
    surface_codes: ["FRAME_ONLY"],
  },
  {
    id: "p3",
    sku: "IMS-CH-01",
    name: "Cafe Chair",
    category: "SS & MS Chairs",
    product_type: "CHAIR",
    base_length_ft: 1.5,
    base_width_ft: 1.5,
    main_image_url: "/images/placeholder-chair.svg",
    from_price: 1899,
    use_cases: ["CAFE"],
    material_tags: ["MS"],
    available_materials: ["MS"],
    surface_codes: ["METAL_SEAT"],
  },
];

describe("filterAndSortCatalog (instant client SS/MS switching)", () => {
  it("filters MS and SS products accurately without server round-trips", () => {
    const ssOnly = filterAndSortCatalog(SAMPLE_CATALOG, { material: "SS" });
    expect(ssOnly.map((p) => p.sku)).toEqual(["IMS-CF-42", "IMS-SS-CT"]);

    const msOnly = filterAndSortCatalog(SAMPLE_CATALOG, { material: "MS" });
    expect(msOnly.map((p) => p.sku)).toEqual(["IMS-CF-42", "IMS-CH-01"]);
  });

  it("filters by category, budget, surface, and sorts by price ascending/descending", () => {
    const chairs = filterAndSortCatalog(SAMPLE_CATALOG, {
      category: "SS & MS Chairs",
    });
    expect(chairs.map((p) => p.sku)).toEqual(["IMS-CH-01"]);

    const under2k = filterAndSortCatalog(SAMPLE_CATALOG, {
      budget: "under-2000",
    });
    expect(under2k.map((p) => p.sku)).toEqual(["IMS-CH-01"]);

    const rubberwood = filterAndSortCatalog(SAMPLE_CATALOG, {
      surface: "RUBBERWOOD",
    });
    expect(rubberwood.map((p) => p.sku)).toEqual(["IMS-CF-42"]);

    const asc = filterAndSortCatalog(SAMPLE_CATALOG, { sort: "price-asc" });
    expect(asc.map((p) => p.sku)).toEqual([
      "IMS-CH-01",
      "IMS-CF-42",
      "IMS-SS-CT",
    ]);

    const desc = filterAndSortCatalog(SAMPLE_CATALOG, { sort: "price-desc" });
    expect(desc.map((p) => p.sku)).toEqual([
      "IMS-SS-CT",
      "IMS-CF-42",
      "IMS-CH-01",
    ]);
  });

  it("handles 20+ rapid SS/MS switches deterministically in under 50ms", () => {
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) {
      const mat = i % 2 === 0 ? "SS" : "MS";
      const res = filterAndSortCatalog(SAMPLE_CATALOG, { material: mat });
      expect(res.length).toBe(2);
    }
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(50);
  });
});

describe("client catalog & variant price cache + deduplication", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setCatalogCacheRevision("test-rev-1");
  });

  it("reuses seeded variant prices with zero network requests", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const samplePrice: CachedVariantPrice = {
      variant_id: "11111111-1111-4111-8111-111111111111",
      variant_code: "V-STD-MS",
      quantity: 1,
      unit_price: 3499,
      total_price: 3499,
      price_basis: "GST_EXCLUSIVE",
      gst_rate: 18,
      gst_amount: 629.82,
      availability: "MADE_TO_ORDER",
      lead_time_days: 7,
      requires_quote: false,
      quote_reason: null,
    };

    seedVariantPriceCache({ [samplePrice.variant_id]: samplePrice }, 1);
    const { cached, missing } = getCachedVariantPrices([samplePrice.variant_id], 1);
    expect(missing).toEqual([]);
    expect(cached[samplePrice.variant_id].unit_price).toBe(3499);

    const result = await fetchBatchVariantPricesCached([samplePrice.variant_id], 1);
    expect(result[samplePrice.variant_id].unit_price).toBe(3499);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Quantity mismatch must not return quantity=1 price for quantity=10
    const qty10 = getCachedVariantPrices([samplePrice.variant_id], 10);
    expect(qty10.missing).toEqual([samplePrice.variant_id]);
    expect(qty10.cached).toEqual({});

    // Revision bump must invalidate older cached prices cleanly
    setCatalogCacheRevision("test-rev-2");
    const afterBump = getCachedVariantPrices([samplePrice.variant_id], 1);
    expect(afterBump.missing).toEqual([samplePrice.variant_id]);
  });

  it("deduplicates concurrent in-flight batch price requests into 1 fetch", async () => {
    const v1 = "22222222-2222-4222-8222-222222222222";
    const v2 = "33333333-3333-4333-8333-333333333333";
    const mockPrices: Record<string, CachedVariantPrice> = {
      [v1]: {
        variant_id: v1,
        variant_code: "V1",
        quantity: 5,
        unit_price: 2999,
        total_price: 14995,
        price_basis: "GST_EXCLUSIVE",
        gst_rate: 18,
        gst_amount: 2699.1,
        availability: "IN_STOCK",
        lead_time_days: 3,
        requires_quote: false,
        quote_reason: null,
      },
      [v2]: {
        variant_id: v2,
        variant_code: "V2",
        quantity: 5,
        unit_price: 3999,
        total_price: 19995,
        price_basis: "GST_EXCLUSIVE",
        gst_rate: 18,
        gst_amount: 3599.1,
        availability: "IN_STOCK",
        lead_time_days: 3,
        requires_quote: false,
        quote_reason: null,
      },
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ prices: mockPrices }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const [r1, r2] = await Promise.all([
      fetchBatchVariantPricesCached([v1, v2], 5),
      fetchBatchVariantPricesCached([v2, v1], 5),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(r1[v1].unit_price).toBe(2999);
    expect(r2[v2].unit_price).toBe(3999);
  });

  it("normalizes config cache keys regardless of key ordering and caches config prices", async () => {
    expect(stableStringify({ b: 2, a: { y: 1, x: 0 } })).toBe(
      stableStringify({ a: { x: 0, y: 1 }, b: 2 })
    );
    expect(variantPriceCacheKey("var-1", 5, "rev-x")).toBe("rev-x:var-1:5:INR");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ unit_price: 4299, total_price: 4299, requires_quote: false }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await fetchConfigPriceCached<{ unit_price: number }>("table", {
      sku: "IMS-CF-42",
      quantity: 1,
      frame_material: "SS",
    });
    expect(res?.unit_price).toBe(4299);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const syncHit = getCachedConfigPrice<{ unit_price: number }>("table", {
      frame_material: "SS",
      quantity: 1,
      sku: "IMS-CF-42",
    });
    expect(syncHit?.unit_price).toBe(4299);
  });

  it("handles API 429/500 failures cleanly without caching errors, handles unavailable variants, and revalidates stale entries", async () => {
    const vFail = "44444444-4444-4444-8444-444444444444";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Too many requests" }), { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            prices: {
              [vFail]: {
                variant_id: vFail,
                variant_code: "V-UNAVAIL",
                quantity: 1,
                unit_price: null,
                total_price: null,
                price_basis: null,
                gst_rate: null,
                gst_amount: null,
                availability: "UNAVAILABLE",
                lead_time_days: null,
                requires_quote: true,
                quote_reason: "VARIANT_NOT_PUBLISHED",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    // 429 must return {} and NOT cache failure
    const failedRes = await fetchBatchVariantPricesCached([vFail], 1);
    expect(failedRes).toEqual({});
    expect(getCachedVariantPrices([vFail], 1).missing).toEqual([vFail]);

    // Subsequent retry succeeds and explicitly represents UNAVAILABLE / requires_quote
    const recoveredRes = await fetchBatchVariantPricesCached([vFail], 1);
    expect(recoveredRes[vFail].availability).toBe("UNAVAILABLE");
    expect(recoveredRes[vFail].requires_quote).toBe(true);
    expect(recoveredRes[vFail].unit_price).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Stale entry (> priceFreshMs, <= priceMaxAgeMs) is flagged stale yet served immediately,
    // and forceRefresh updates the cache to the fresh server price.
    const vStale = "55555555-5555-4555-8555-555555555555";
    const nowSpy = vi.spyOn(Date, "now");
    nowSpy.mockReturnValue(1_000_000);
    seedVariantPriceCache(
      {
        [vStale]: {
          variant_id: vStale,
          variant_code: "V-STALE",
          quantity: 1,
          unit_price: 1500,
          total_price: 1500,
          price_basis: "GST_EXCLUSIVE",
          gst_rate: 18,
          gst_amount: 270,
          availability: "IN_STOCK",
          lead_time_days: 3,
          requires_quote: false,
          quote_reason: null,
        },
      },
      1
    );

    nowSpy.mockReturnValue(1_000_000 + CACHE_CONFIG.priceFreshMs + 5_000);
    const staleCheck = getCachedVariantPrices([vStale], 1);
    expect(staleCheck.cached[vStale].unit_price).toBe(1500);
    expect(staleCheck.stale).toEqual([vStale]);
    expect(staleCheck.missing).toEqual([]);

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          prices: {
            [vStale]: {
              variant_id: vStale,
              variant_code: "V-STALE",
              quantity: 1,
              unit_price: 1650,
              total_price: 1650,
              price_basis: "GST_EXCLUSIVE",
              gst_rate: 18,
              gst_amount: 297,
              availability: "IN_STOCK",
              lead_time_days: 3,
              requires_quote: false,
              quote_reason: null,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const refreshed = await fetchBatchVariantPricesCached([vStale], 1, [], {
      forceRefresh: true,
    });
    expect(refreshed[vStale].unit_price).toBe(1650);
    expect(getCachedVariantPrices([vStale], 1).cached[vStale].unit_price).toBe(1650);

    // Past maxAgeMs, entry expires cleanly
    nowSpy.mockReturnValue(1_000_000 + CACHE_CONFIG.priceFreshMs + 5_000 + CACHE_CONFIG.priceMaxAgeMs + 1000);
    expect(getCachedVariantPrices([vStale], 1).missing).toEqual([vStale]);
  });
});

describe("SEO, robots, structured data & public leak protections", () => {
  it("aligns robots, canonical URL, WebSite, Organization, and ItemList schemas", () => {
    expect(SITE_URL).toBe("https://www.sanraliving.com");

    const r = robots();
    expect(r.sitemap).toBe("https://www.sanraliving.com/sitemap.xml");
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const gpt = rules.find((rule) => rule.userAgent === "GPTBot");
    const oai = rules.find((rule) => rule.userAgent === "OAI-SearchBot");
    expect(gpt?.disallow).toEqual(["/"]);
    expect(oai?.allow).toContain("/");

    const prevEnv = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = "preview";
    const previewRobots = robots();
    const previewRules = Array.isArray(previewRobots.rules)
      ? previewRobots.rules
      : [previewRobots.rules];
    expect(previewRules[0]?.disallow).toEqual(["/"]);
    process.env.VERCEL_ENV = prevEnv;

    const org = buildOrganizationJsonLd();
    expect(org.legalName).toBe("Indian Make Steel Industries");
    expect(org.url).toBe("https://www.sanraliving.com");

    const site = buildWebSiteJsonLd();
    expect(site["@type"]).toBe("WebSite");
    expect(site.url).toBe("https://www.sanraliving.com");

    const list = buildItemListJsonLd({
      name: "Steel Chairs",
      url: "https://www.sanraliving.com/collections/steel-chairs",
      items: [{ sku: "SANRA-CHAIR-002", name: "Chair 002", price: 1080 }],
    });
    expect(list["@type"]).toBe("ItemList");
    expect(list.numberOfItems).toBe(1);
  });

  it("never exposes private costing fields in public catalog/price API files", () => {
    const publicFiles = [
      "app/api/catalog/route.ts",
      "lib/catalog/filterCatalog.ts",
      "lib/pricing/publicSchedule.ts",
      "lib/client/catalogCache.ts",
      "components/CatalogExplorer.tsx",
      "components/VariantConfigurator.tsx",
      "components/TableConfigurator.tsx",
      "components/TypeConfigurator.tsx",
      "components/SetConfigurator.tsx",
    ];
    for (const rel of publicFiles) {
      const src = readFileSync(path.join(process.cwd(), rel), "utf8");
      for (const secret of [
        "manufacturing_cost",
        "base_pipe_weight_18g_kg",
        "cost_per_unit",
        "retail_margin_pct",
        "labor_cost",
      ]) {
        expect(src, `${rel} must not reference ${secret}`).not.toContain(secret);
      }
    }
  });
});

describe("Phase 2 instant quantity pricing schedules & bracket cache", () => {
  const basePricing: PrivateVariantPricing = {
    variant_id: "77777777-7777-4777-8777-777777777777",
    manufacturing_cost: 620,
    cost_source: "MANUAL",
    cost_effective_from: null,
    pricing_profile_id: "prof-1",
    price_override_ex_gst: 1020,
    price_override_inc_gst: null,
    min_selling_price: 900,
    internal_notes: "confidential",
    updated_by: null,
    updated_at: "2026-12-06T00:00:00.000Z",
  };

  const exclProfile: PrivatePricingProfile = {
    id: "prof-1",
    code: "STD_EXCL",
    name: "Standard GST Excl",
    channel: "RETAIL",
    margin_type: "MARKUP",
    default_margin_pct: 40,
    min_margin_pct: 20,
    rounding_rule: "NONE",
    gst_rate: 18,
    gst_mode: "EXCLUSIVE",
    is_active: true,
  };

  const inclProfile: PrivatePricingProfile = {
    ...exclProfile,
    id: "prof-2",
    code: "STD_INCL",
    gst_mode: "INCLUSIVE",
  };

  const tiers: PrivatePricingTier[] = [
    {
      id: "t1",
      scope: "VARIANT",
      product_type: "CHAIR",
      product_id: null,
      variant_id: basePricing.variant_id,
      min_qty: 10,
      max_qty: 24,
      model: "DISCOUNT_PCT",
      value: 5,
      priority: 10,
      is_active: true,
    },
    {
      id: "t2",
      scope: "VARIANT",
      product_type: "CHAIR",
      product_id: null,
      variant_id: basePricing.variant_id,
      min_qty: 25,
      max_qty: null,
      model: "DISCOUNT_PCT",
      value: 10,
      priority: 10,
      is_active: true,
    },
  ];

  const bulkRule: PrivateBulkRule = {
    id: "b1",
    product_type: "CHAIR",
    min_qty: 4,
    below_min_action: "QUOTE_REQUIRED",
    below_min_value: null,
    special_quote_qty: 100,
    special_quote_action: "QUOTE_REQUIRED",
    scope: "LINE",
    is_active: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    setCatalogCacheRevision("rev-phase2-tests");
  });

  it("matches evaluateVariantPricing across MOQ, bulk tiers, quote thresholds, and GST modes", () => {
    for (const profile of [exclProfile, inclProfile]) {
      const schedule = buildVariantPriceSchedule({
        variantId: basePricing.variant_id,
        variantCode: "CHR-STD-BLK",
        availability: "IN_STOCK",
        leadTimeDays: 3,
        sizeCode: "STD",
        pricing: basePricing,
        profile,
        bulkRule,
        tiers,
        revision: "rev-phase2-tests",
        nowMs: 1_000_000,
      });

      // Verify zero private costing fields leaked onto the schedule
      const serialized = JSON.stringify(schedule);
      for (const secret of [
        "manufacturing_cost",
        "min_selling_price",
        "default_margin_pct",
        "confidential",
        "620",
      ]) {
        expect(serialized).not.toContain(secret);
      }

      for (const qty of [1, 3, 4, 9, 10, 24, 25, 99, 100, 250]) {
        const expected = evaluateVariantPricing({
          variantId: basePricing.variant_id,
          variantCode: "CHR-STD-BLK",
          availability: "IN_STOCK",
          leadTimeDays: 3,
          sizeCode: "STD",
          quantity: qty,
          pricing: basePricing,
          profile,
          bulkRule,
          tiers,
        });
        const actual = evaluatePublicScheduleAtQuantity(schedule, qty, 1_000_500);
        expect(actual).not.toBeNull();
        expect(actual?.requires_quote).toBe(expected.requires_quote);
        expect(actual?.quote_reason).toBe(expected.quote_reason);
        expect(actual?.unit_price).toBe(expected.unit_price);
        expect(actual?.total_price).toBe(expected.total_price);
        expect(actual?.price_basis).toBe(expected.price_basis);
        expect(actual?.gst_rate).toBe(expected.gst_rate);
      }
    }
  });

  it("serves 100 rapid increments/decrements and manual jumps with 0 fetch calls, then invalidates when expired", () => {
    const vid = "88888888-8888-4888-8888-888888888888";
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(2_000_000);
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const schedule: PublicVariantPriceSchedule = {
      variant_id: vid,
      variant_code: "V-RAPID",
      availability: "IN_STOCK",
      lead_time_days: 5,
      price_basis: "GST_EXCLUSIVE",
      gst_rate: 18,
      moq_qty: 1,
      below_moq_requires_quote: false,
      special_quote_qty: 1000,
      brackets: [
        { min_qty: 1, max_qty: 9, unit_price: 1020, unit_gst_amount: 183.6 },
        { min_qty: 10, max_qty: 24, unit_price: 969, unit_gst_amount: 174.42 },
        { min_qty: 25, max_qty: 999, unit_price: 918, unit_gst_amount: 165.24 },
      ],
      revision: "rev-phase2-tests",
      expires_at: 2_300_000,
    };

    seedVariantScheduleCache({ [vid]: schedule }, "rev-phase2-tests");

    // 100 rapid sequential updates (1 -> 50 -> 1) + manual jumps
    for (let q = 1; q <= 50; q++) {
      const evaluated = evaluateCachedVariantPrice(vid, q, 2_001_000);
      expect(evaluated?.requires_quote).toBe(false);
    }
    for (let q = 50; q >= 1; q--) {
      const evaluated = evaluateCachedVariantPrice(vid, q, 2_001_500);
      expect(evaluated?.requires_quote).toBe(false);
    }
    for (const jump of [1, 10, 25, 50, 100, 500]) {
      const res = evaluateCachedVariantPrice(vid, jump, 2_002_000);
      expect(res?.total_price).toBe((res?.unit_price ?? 0) * jump);
    }
    expect(evaluateCachedVariantPrice(vid, 1, 2_002_000)?.total_price).toBe(1020);
    expect(evaluateCachedVariantPrice(vid, 2, 2_002_000)?.total_price).toBe(2040);
    expect(evaluateCachedVariantPrice(vid, 3, 2_002_000)?.total_price).toBe(3060);
    expect(evaluateCachedVariantPrice(vid, 10, 2_002_000)?.total_price).toBe(9690);
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    // After schedule expires, fallback cleanly marks variant as missing
    nowSpy.mockReturnValue(2_350_000);
    expect(evaluateCachedVariantPrice(vid, 10)).toBeNull();
    expect(getCachedVariantSchedules([vid]).missing).toEqual([vid]);
  });

  it("scales Set and Table bracket caches locally on quantity changes without extra requests", () => {
    seedConfigPriceCache(
      "set",
      { sku: "SET-CAFE-4", quantity: 1, item_selections: {} },
      {
        unit_price: 15999,
        total_price: 15999,
        requires_quote: false,
        min_qty: 1,
        special_quote_qty: 20,
      }
    );

    const qty4 = getCachedConfigPrice<{ total_price?: number; requires_quote?: boolean }>(
      "set",
      { sku: "SET-CAFE-4", quantity: 4, item_selections: {} }
    );
    expect(qty4?.total_price).toBe(15999 * 4);
    expect(qty4?.requires_quote).toBe(false);

    const qty20 = getCachedConfigPrice<{ requires_quote?: boolean }>(
      "set",
      { sku: "SET-CAFE-4", quantity: 20, item_selections: {} }
    );
    expect(qty20?.requires_quote).toBe(true);
  });
});

describe("Brand identity, favicon assets & mobile product page layout", () => {
  it("provides extracted SANRA emblem favicons across required sizes, ICO, SVG, and Apple icon", async () => {
    const requiredFiles = [
      "app/favicon.ico",
      "public/icons/icon.svg",
      "public/icons/icon-16x16.png",
      "public/icons/icon-32x32.png",
      "public/icons/icon-48x48.png",
      "public/icons/icon-96x96.png",
      "public/icons/icon-192x192.png",
      "public/icons/icon-512x512.png",
      "public/icons/apple-touch-icon.png",
    ];
    for (const rel of requiredFiles) {
      const buf = readFileSync(path.join(process.cwd(), rel));
      expect(buf.byteLength, `${rel} must be non-empty`).toBeGreaterThan(100);
    }

    const { default: manifest } = await import("@/app/manifest");
    const m = manifest();
    expect(m.name).toContain("SANRA LIVING");
    expect(m.icons?.some((i) => i.sizes === "192x192")).toBe(true);
    expect(m.icons?.some((i) => i.sizes === "512x512")).toBe(true);
  });

  it("places VariantConfigurator product specifications, warranty, and related products after pricing and WhatsApp quote controls", () => {
    const src = readFileSync(
      path.join(process.cwd(), "components/VariantConfigurator.tsx"),
      "utf8"
    );
    expect(src).toContain("text-2xl sm:text-[28px] lg:text-[32px] font-bold");
    expect(src).toContain('objectFit="contain"');
    const titleIdx = src.indexOf("<h1");
    const priceIdx = src.indexOf("Current Selected Price");
    const qtyIdx = src.indexOf("Minimum order quantity:");
    const totalIdx = src.indexOf("Total Estimated Price");
    const whatsappBtnIdx = src.indexOf("WhatsApp Enquiry");
    const specsIdx = src.indexOf("Product Specifications &amp; Advanced Details");
    const warrantyIdx = src.indexOf("Delivery &amp; Warranty Information");
    const relatedIdx = src.indexOf("Related Products");

    expect(titleIdx).toBeGreaterThan(-1);
    expect(priceIdx).toBeGreaterThan(titleIdx);
    expect(qtyIdx).toBeGreaterThan(priceIdx);
    expect(totalIdx).toBeGreaterThan(qtyIdx);
    expect(whatsappBtnIdx).toBeGreaterThan(totalIdx);
    expect(specsIdx).toBeGreaterThan(whatsappBtnIdx);
    expect(warrantyIdx).toBeGreaterThan(specsIdx);
    expect(relatedIdx).toBeGreaterThan(warrantyIdx);
  });
});
