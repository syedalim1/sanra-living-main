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

  return (
    <article className="sanra-product-card">
      <div className="sanra-product-card-photo">
        <Link href={href} className="block" aria-label={displayName}>
          <WatermarkedImage
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 32vw"
            src={image}
            alt={`${displayName} (${formatMaterialLabel(selectedMaterial)})`}
            aspectRatio="video"
            priority={priority}
            className="sanra-product-card-view"
          />
        </Link>
      </div>
      <div className="sanra-product-card-copy">
        <h3>
          <Link href={href}>{displayName}</Link>
        </h3>
        <div className="sanra-product-card-bottom">
          <div>
            <strong>
              {product.from_price == null
                ? "Request Quote"
                : `From ₹${product.from_price.toLocaleString("en-IN")}`}
            </strong>
            {product.from_price != null && (
              <span className="block text-[11px] text-[var(--muted)] font-normal mt-0.5">
                {product.moq_qty != null && product.moq_qty > 1
                  ? `GST extra · Min ${product.moq_qty} pcs`
                  : "GST extra"}
              </span>
            )}
          </div>
          <Link
            href={href}
            className="sanra-button sanra-button--outline min-h-[38px] px-3.5 py-2 text-xs"
            aria-label={`View ${displayName}`}
          >
            View Product
          </Link>
        </div>
      </div>
    </article>
  );
});

export default ProductCard;
