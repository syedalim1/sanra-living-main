"use client";

import { useState } from "react";
import Link from "next/link";
import { productPath } from "@/lib/site";
import { formatDimensionsSummary, type DimensionUnitsMap } from "@/lib/dimensions";
import { resolveMaterialMainImage } from "@/lib/media/materialImages";
import WatermarkedImage from "./WatermarkedImage";

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  base_length_ft: number | null;
  base_width_ft: number | null;
  base_height_ft?: number | null;
  dimension_units?: Partial<DimensionUnitsMap> | null;
  main_image_url: string | null;
  ms_main_image_url?: string | null;
  ss_main_image_url?: string | null;
  ms_gallery_images?: string[] | null;
  ss_gallery_images?: string[] | null;
  image_review_required?: boolean;
  default_frame_material?: "MS" | "SS" | null;
  hover_blueprint_img?: string | null;
  from_price: number | null;
  use_cases?: string[];
  material_tags?: string[];
  available_materials?: Array<"SS" | "MS">;
  available_builds?: string[];
  surface_codes?: string[];
  moq_qty?: number | null;
}

export default function ProductCard({
  product,
  priority = false,
}: {
  product: CatalogProduct;
  priority?: boolean;
}) {
  const materials: Array<"MS" | "SS"> = product.available_materials?.length
    ? product.available_materials
    : product.default_frame_material
    ? [product.default_frame_material]
    : ["MS"];

  const initialMaterial: "MS" | "SS" =
    product.default_frame_material && materials.includes(product.default_frame_material)
      ? product.default_frame_material
      : materials[0];

  const [selectedMaterial, setSelectedMaterial] = useState<"MS" | "SS">(initialMaterial);

  const image = resolveMaterialMainImage({
    material: selectedMaterial,
    msMainImage: product.ms_main_image_url,
    ssMainImage: product.ss_main_image_url,
    msGallery: product.ms_gallery_images,
    ssGallery: product.ss_gallery_images,
    legacyMainImage: product.main_image_url,
    legacyMaterial: product.default_frame_material,
    imageReviewRequired: product.image_review_required,
  });

  const baseHref = productPath(product.sku);
  const href = materials.length > 1 ? `${baseHref}?material=${selectedMaterial}` : baseHref;
  const dimensionsText = formatDimensionsSummary({
    length_ft: product.base_length_ft,
    width_ft: product.base_width_ft,
    height_ft: product.base_height_ft,
    units: product.dimension_units,
    productType: product.product_type,
  });

  return (
    <article className="sanra-product-card">
      <div className="sanra-product-card-photo">
        <Link href={href} className="block" aria-label={product.name}>
          <WatermarkedImage
            key={`${product.id}-${selectedMaterial}-${image}`}
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 34vw"
            src={image}
            alt={`${product.name} (${selectedMaterial === "SS" ? "Stainless Steel" : "Mild Steel"})`}
            aspectRatio="video"
            priority={priority}
            className="sanra-product-card-view"
          />
        </Link>
      </div>
      <div className="sanra-product-card-copy">
        <div className="flex items-center justify-between gap-2">
          <p className="sanra-label">{product.category}</p>
          <span className="text-[10px] font-mono font-bold text-neutral-500">
            {product.sku}
          </span>
        </div>
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        {dimensionsText && (
          <p className="sanra-product-dimensions">{dimensionsText}</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {materials.length > 1 ? (
            <div className="inline-flex rounded-md border border-neutral-200 bg-neutral-50 p-0.5" role="group" aria-label="Select frame material">
              {materials.map((mat) => {
                const active = selectedMaterial === mat;
                return (
                  <button
                    key={mat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMaterial(mat)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      active
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-700 hover:bg-neutral-200/70"
                    }`}
                  >
                    {mat === "SS" ? "SS · Stainless" : "MS · Mild Steel"}
                  </button>
                );
              })}
            </div>
          ) : (
            materials.map((mat) => (
              <span
                key={mat}
                className="px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-bold text-neutral-700"
              >
                {mat === "SS" ? "Stainless Steel" : "Mild Steel"}
              </span>
            ))
          )}
          {(product.available_builds ?? []).map((build) => (
            <span
              key={build}
              className="px-1.5 py-0.5 rounded bg-neutral-50 border border-neutral-200 text-[10px] text-neutral-600"
            >
              {build}
            </span>
          ))}
          {product.moq_qty != null && product.moq_qty > 1 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
              MOQ {product.moq_qty} pcs
            </span>
          )}
        </div>
        <div className="sanra-product-card-bottom">
          <div>
            <strong>
              {product.from_price == null
                ? "Request Quote"
                : `From ₹${product.from_price.toLocaleString("en-IN")}`}
            </strong>
            {product.from_price != null && product.moq_qty != null && product.moq_qty > 1 && (
              <span className="block text-[10px] text-neutral-500 font-normal">
                Min {product.moq_qty} pcs · GST extra
              </span>
            )}
          </div>
          <Link
            href={href}
            className="sanra-text-link"
            aria-label={`Configure ${product.name}`}
          >
            Configure
          </Link>
        </div>
      </div>
    </article>
  );
}
