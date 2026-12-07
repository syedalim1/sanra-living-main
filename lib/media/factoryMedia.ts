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
      "/images/sanra-pedestal-frame.webp",
      "Indian Make Steel Industries fabrication workshop at SIDCO Coimbatore",
      "Representative steel frame fabrication image — not an actual factory floor photograph"
    ),
    welding: resolveFactoryAsset(
      "/images/factory/welding-jigs.webp",
      "/images/sanra-pedestal-frame.webp",
      "Jig-aligned steel welding and frame assembly at SIDCO Coimbatore",
      "Representative welded mild steel frame — not an actual welding bay photograph"
    ),
    finishing: resolveFactoryAsset(
      "/images/factory/finishing-dispatch.webp",
      "/images/sanra-granite-dining-set.webp",
      "Finished stainless steel and granite assembly prepared for dispatch",
      "Representative finished steel and stone assembly — not an actual dispatch bay photograph"
    ),
  };
}
