"use client";

import { useState } from "react";
import { Save, ExternalLink } from "lucide-react";

export default function SaveAllChangesBar({ previewUrl }: { previewUrl: string }) {
  const [status, setStatus] = useState<string | null>(null);

  function triggerSaveAll() {
    const prodForm = document.getElementById("admin-product-main-form") as HTMLFormElement | null;
    const varSaveBtn = document.getElementById("admin-save-variants-btn") as HTMLButtonElement | null;

    let triggered = 0;
    if (varSaveBtn && !varSaveBtn.disabled) {
      varSaveBtn.click();
      triggered += 1;
    }
    if (prodForm) {
      prodForm.requestSubmit();
      triggered += 1;
    }
    setStatus(
      triggered > 0
        ? "Saving product details and variant prices..."
        : "No pending form controls found."
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
      <div className="text-xs text-neutral-600">
        {status ?? "Save product details, uploaded photos, and pricing matrix together."}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
        >
          <ExternalLink className="size-3.5" />
          Preview Storefront
        </a>
        <button
          type="button"
          onClick={triggerSaveAll}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-bold text-white hover:bg-black cursor-pointer"
        >
          <Save className="size-3.5" />
          Save All Changes
        </button>
      </div>
    </div>
  );
}
