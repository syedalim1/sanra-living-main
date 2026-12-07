import "server-only";

import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import type { KnowledgeArticleRow } from "@/lib/cms/contentService";
import KnowledgeManager from "@/components/admin/KnowledgeManager";

export const instant = false;

export default async function AdminKnowledgePage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const { data, error } = await db
    .from("knowledge_articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6 pb-12">
      <header>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight">
          Blog &amp; Knowledge Centre
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          Publish technical guides on Mild Steel, Stainless Steel, architectural fabrication, and commercial furniture specification.
        </p>
      </header>
      <KnowledgeManager
        articles={(data ?? []) as KnowledgeArticleRow[]}
        migrationMissing={Boolean(error)}
      />
    </div>
  );
}
