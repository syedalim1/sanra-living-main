"use client";

import { useActionState } from "react";
import type { KnowledgeArticleRow } from "@/lib/cms/contentService";
import { KNOWLEDGE_CATEGORIES } from "@/lib/cms/knowledgeSeed";
import {
  saveKnowledgeArticleAction,
  seedDraftKnowledgeArticlesAction,
  type KnowledgeActionState,
} from "@/app/admin/(dashboard)/knowledge/actions";

function ArticleForm({ article }: { article?: KnowledgeArticleRow }) {
  const [state, action, pending] = useActionState<KnowledgeActionState, FormData>(
    saveKnowledgeArticleAction,
    {}
  );

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 text-xs">
      <label className="space-y-1">
        <span className="font-semibold">Title *</span>
        <input
          name="title"
          defaultValue={article?.title ?? ""}
          required
          placeholder="e.g. Mild Steel vs Stainless Steel for Interior Projects"
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">URL Slug *</span>
        <input
          name="slug"
          defaultValue={article?.slug ?? ""}
          required
          placeholder="e.g. mild-steel-vs-stainless-steel-for-interior-projects"
          className="w-full border border-neutral-300 p-2 rounded font-mono"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Category</span>
        <select
          name="category"
          defaultValue={article?.category ?? KNOWLEDGE_CATEGORIES[0]}
          className="w-full border border-neutral-300 p-2 rounded"
        >
          {KNOWLEDGE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Publication Status</span>
        <select
          name="status"
          defaultValue={article?.status ?? "DRAFT"}
          className="w-full border border-neutral-300 p-2 rounded"
        >
          <option value="DRAFT">DRAFT (Pending Verification)</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Author</span>
        <input
          name="author_name"
          defaultValue={article?.author_name ?? "SANRA Editorial Desk"}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Technical Reviewer</span>
        <input
          name="reviewer_name"
          defaultValue={article?.reviewer_name ?? ""}
          placeholder="Name of reviewer"
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1 sm:col-span-2">
        <span className="font-semibold">Sources / Attribution</span>
        <input
          name="sources_text"
          defaultValue={article?.sources_text ?? ""}
          placeholder="e.g. Indian Make Steel Industries fabrication practice"
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1 sm:col-span-2">
        <span className="font-semibold">Excerpt</span>
        <input
          name="excerpt"
          defaultValue={article?.excerpt ?? ""}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1 sm:col-span-2">
        <span className="font-semibold">Article Body (Markdown / Plain Text) *</span>
        <textarea
          name="body_markdown"
          rows={6}
          required
          defaultValue={article?.body_markdown ?? ""}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Cover Image URL</span>
        <input
          name="cover_image_url"
          defaultValue={article?.cover_image_url ?? ""}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Media Provenance</span>
        <select
          name="media_provenance"
          defaultValue={article?.media_provenance ?? "ORIGINAL_COMPANY_MEDIA"}
          className="w-full border border-neutral-300 p-2 rounded"
        >
          <option value="ORIGINAL_COMPANY_MEDIA">Original Company Media</option>
          <option value="AI_CONCEPT">AI Concept</option>
          <option value="TEMPORARY_STOCK">Temporary Stock</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold">SEO Title</span>
        <input
          name="seo_title"
          defaultValue={article?.seo_title ?? ""}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <label className="space-y-1">
        <span className="font-semibold">Meta Description</span>
        <input
          name="meta_description"
          defaultValue={article?.meta_description ?? ""}
          className="w-full border border-neutral-300 p-2 rounded"
        />
      </label>

      <div className="sm:col-span-2 flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="bg-[#111111] text-white px-4 py-2 rounded font-bold text-[11px] hover:bg-black disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save Article"}
        </button>
        {state.error && <span className="text-red-700">{state.error}</span>}
        {state.message && <span className="text-emerald-700">{state.message}</span>}
      </div>
    </form>
  );
}

export default function KnowledgeManager({
  articles,
  migrationMissing,
}: {
  articles: KnowledgeArticleRow[];
  migrationMissing: boolean;
}) {
  const [seedState, seedAction, seeding] = useActionState<KnowledgeActionState, FormData>(
    seedDraftKnowledgeArticlesAction,
    {}
  );

  return (
    <div className="space-y-4">
      {migrationMissing && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-4 rounded-lg">
          Apply <code>supabase/migrations/20261207150000_cms_and_knowledge_centre.sql</code> to create and publish Knowledge Centre articles.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-200 bg-white rounded-xl p-4">
        <p className="text-xs text-neutral-600">
          Keep articles requiring owner verification in <strong>DRAFT</strong> status until reviewed.
        </p>
        <form action={seedAction} className="flex items-center gap-2">
          <button
            type="submit"
            disabled={seeding}
            className="border border-neutral-300 bg-neutral-50 px-3 py-1.5 rounded text-xs font-semibold hover:bg-neutral-100"
          >
            {seeding ? "Syncing..." : "Sync 12 Draft Articles"}
          </button>
          {seedState.error && <span className="text-xs text-red-700">{seedState.error}</span>}
          {seedState.message && <span className="text-xs text-emerald-700">{seedState.message}</span>}
        </form>
      </div>

      <details className="border border-neutral-200 bg-white rounded-xl p-5">
        <summary className="cursor-pointer font-bold text-sm">
          + New Knowledge Centre Article
        </summary>
        <div className="mt-4">
          <ArticleForm />
        </div>
      </details>

      {articles.map((art) => (
        <details key={art.id} className="border border-neutral-200 bg-white rounded-xl p-5">
          <summary className="cursor-pointer flex items-center justify-between text-xs font-bold">
            <span>{art.title}</span>
            <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px]">
              {art.category} · {art.status}
            </span>
          </summary>
          <div className="mt-4">
            <ArticleForm article={art} />
          </div>
        </details>
      ))}
    </div>
  );
}
