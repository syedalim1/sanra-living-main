import "server-only";

import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { listCmsSections } from "@/lib/cms/contentService";
import CmsManager from "@/components/admin/CmsManager";

export const instant = false;

export default async function AdminCmsPage() {
  await connection();
  await requireAdmin();
  const { rows, migrationMissing } = await listCmsSections();

  return (
    <div className="space-y-6 pb-12">
      <header>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight">
          Website Content CMS
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          Manage Homepage copy, Services, Design Concepts, Materials &amp; Finishes, FAQs, Company Profile, and Global SEO/Settings with Draft &amp; Published states.
        </p>
      </header>
      <CmsManager rows={rows} migrationMissing={migrationMissing} />
    </div>
  );
}
