"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { History, RotateCcw, Loader2, CheckCircle2 } from "lucide-react";
import type { ProductRevisionSummary } from "@/lib/admin/productRevisions";
import {
  restoreProductRevisionAction,
  type RevisionActionState,
} from "./revision-actions";

const initialState: RevisionActionState = {};

export default function ProductRevisionsPanel({
  productId,
  revisions,
}: {
  productId: string;
  revisions: ProductRevisionSummary[];
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(restoreProductRevisionAction, initialState);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-neutral-600" />
          <h3 className="text-sm font-bold text-neutral-900">
            Change History &amp; Snapshot Restore
          </h3>
        </div>
        <span className="text-[11px] text-neutral-500">
          {revisions.length} snapshot(s)
        </span>
      </div>

      {state.error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {state.message}
        </p>
      )}

      {revisions.length === 0 ? (
        <p className="text-xs text-neutral-500">
          Snapshots are automatically recorded whenever you save product details or prices.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-100 text-xs">
          {revisions.map((rev) => (
            <li
              key={rev.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-neutral-800 truncate">{rev.summary}</p>
                <p className="text-[11px] text-neutral-500">
                  {rev.actor_email} · {String(rev.created_at).slice(0, 16).replace("T", " ")}
                </p>
              </div>
              <form
                action={action}
                onSubmit={(e) => {
                  if (
                    !window.confirm(
                      "Restore product details and variant pricing to this snapshot?"
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="product_id" value={productId} />
                <input type="hidden" name="revision_id" value={rev.id} />
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-[11px] font-bold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                >
                  {pending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                  Restore
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
