import fs from "node:fs";
import path from "node:path";

export interface FactoryMediaAsset {
  src: string;
  alt: string;
  isRepresentative: boolean;
  label: string;
}

/**
 * Original Media Replacement Controls:
 * Place authentic factory photographs at:
 *   - public/images/factory/workshop-overview.webp
 *   - public/images/factory/welding-jigs.webp
 *   - public/images/factory/finishing-dispatch.webp
 * When present on disk, these authentic photographs automatically replace
 * the temporary representative visuals without code changes.
 */
function resolveFactoryAsset(
  preferredPublicPath: string,
  fallbackPublicPath: string,
  authenticAlt: string,
  representativeAlt: string
): FactoryMediaAsset {
  try {
    const cleanRel = preferredPublicPath.replace(/^\/+/, "");
    const absPath = path.join(process.cwd(), "public", cleanRel);
    if (fs.existsSync(absPath)) {
      return {
        src: preferredPublicPath,
        alt: authenticAlt,
        isRepresentative: false,
        label: "SIDCO Coimbatore Factory Photograph",
      };
    }
  } catch {
    // Fallback to representative asset
  }

  return {
    src: fallbackPublicPath,
    alt: representativeAlt,
    isRepresentative: true,
    label: "Representative / Illustrative — Not an actual factory photograph",
  };
}

export function getFactoryMediaSet() {
  return {
    workshop: resolveFactoryAsset(
      "/images/factory/workshop-overview.webp",
      "/images/concepts/fabrication-jig-assembly.webp",
      "Indian Make Steel Industries fabrication workshop at SIDCO Coimbatore",
      "Representative metal fabrication workshop — not an actual SANRA factory photograph"
    ),
    welding: resolveFactoryAsset(
      "/images/factory/welding-jigs.webp",
      "/images/concepts/metal-fabrication-welding-process.webp",
      "Jig-aligned steel welding and frame assembly at SIDCO Coimbatore",
      "Representative TIG welding process — not an actual SANRA workshop photograph"
    ),
    finishing: resolveFactoryAsset(
      "/images/factory/finishing-dispatch.webp",
      "/images/concepts/stainless-steel-polishing.webp",
      "Finished stainless steel and metal assembly prepared for dispatch",
      "Representative metal finishing and polishing — not an actual SANRA factory photograph"
    ),
  };
}
