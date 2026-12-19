"use client";

import { memo } from "react";
import Link from "next/link";
import { productPath } from "@/lib/site";
import { resolveMaterialMainImage } from "@/lib/media/materialImages";
import {
  formatMaterialLabel,
  resolveMaterialConsistentTitle,
  simplifyProductName,
} from "@/lib/materialDisplay";
import type { CatalogProduct } from "@/lib/catalog/filterCatalog";
import WatermarkedImage from "./WatermarkedImage";

export type { CatalogProduct };

const ProductCard = memo(function ProductCard({
  product,
  priority = false,
  preferredMaterial,
}: {
  product: CatalogProduct;
  priority?: boolean;
  preferredMaterial?: "MS" | "SS";
}) {
  const materials: Array<"MS" | "SS"> = product.available_materials?.length
    ? product.available_materials
    : product.default_frame_material
    ? [product.default_frame_material]
    : ["MS"];

  const selectedMaterial: "MS" | "SS" =
    preferredMaterial && materials.includes(preferredMaterial)
      ? preferredMaterial
      : product.default_frame_material && materials.includes(product.default_frame_material)
      ? product.default_frame_material
      : materials[0];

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

  const shortName = simplifyProductName(product.name, materials);
  const displayName = preferredMaterial
    ? resolveMaterialConsistentTitle(shortName, selectedMaterial)
    : shortName;

  const baseHref = productPath(product.sku);
  const href = preferredMaterial ? `${baseHref}?material=${selectedMaterial}` : baseHref;

  const variantHint = [
    product.grouped_variants_count && product.grouped_variants_count > 1
      ? `${product.grouped_variants_count} designs`
      : null,
    ...materials.map((m) => (m === "SS" ? "Stainless Steel" : "Mild Steel")),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="h-full">
      <Link
        href={href}
        aria-label={`${displayName} — View Options`}
        className="group flex flex-col h-full bg-white border border-[var(--line)] hover:border-[#111111] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        <div className="bg-[#F6F5F1] border-b border-[var(--line)] p-2 sm:p-3">
          <WatermarkedImage
            sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 23vw"
            src={image}
            alt={`${displayName} (${formatMaterialLabel(selectedMaterial)})`}
            aspectRatio="square"
            objectFit="contain"
            priority={priority}
            className="bg-transparent"
          />
        </div>

        <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-4 gap-2.5">
          <div>
            <h3 className="line-clamp-2 min-h-[2.35rem] sm:min-h-[2.65rem] text-[13px] sm:text-[15px] font-semibold leading-snug tracking-tight text-[#111111] group-hover:underline">
              {displayName}
            </h3>
            <p className="mt-1 text-[11px] text-[var(--muted)] truncate">
              {variantHint}
            </p>
          </div>

          <div className="mt-auto space-y-2.5 pt-1">
            <div>
              <strong className="block text-[15px] sm:text-[17px] font-bold tracking-tight text-[#111111]">
                {product.from_price == null
                  ? "Request Quote"
                  : `From ₹${product.from_price.toLocaleString("en-IN")}`}
              </strong>
              <span className="block text-[11px] text-[var(--muted)] leading-tight mt-0.5">
                {product.from_price != null
                  ? product.moq_qty != null && product.moq_qty > 1
                    ? `GST extra · Min ${product.moq_qty} pcs`
                    : "GST extra"
                  : product.moq_qty != null && product.moq_qty > 1
                    ? `Min ${product.moq_qty} pcs`
                    : "Made to order"}
              </span>
            </div>

            <span className="w-full inline-flex items-center justify-center min-h-[36px] sm:min-h-[40px] px-3 py-1.5 border border-[#111111] bg-white text-[#111111] text-[11px] sm:text-xs font-semibold tracking-wide group-hover:bg-[#111111] group-hover:text-white transition-colors">
              View Options
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
});

export default ProductCard;
