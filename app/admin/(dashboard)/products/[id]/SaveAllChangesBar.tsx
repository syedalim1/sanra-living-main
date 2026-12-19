"use client";

import { useEffect, useRef, useState } from "react";
import { Save, ExternalLink, Loader2 } from "lucide-react";

type SaveResultDetail = { ok: boolean; error?: string; message?: string };

export default function SaveAllChangesBar({ previewUrl }: { previewUrl: string }) {
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; text: string }>({
    kind: "idle",
    text: "Save product details, uploaded photos, and pricing matrix together.",
  });
  const pendingProdRef = useRef<((res: SaveResultDetail) => void) | null>(null);
  const pendingVarRef = useRef<((res: SaveResultDetail) => void) | null>(null);

  useEffect(() => {
    const onProductResult = (event: Event) => {
      const detail = (event as CustomEvent<SaveResultDetail>).detail;
      if (pendingProdRef.current) {
        const resolve = pendingProdRef.current;
        pendingProdRef.current = null;
        resolve(detail);
      }
    };
    const onVariantsResult = (event: Event) => {
      const detail = (event as CustomEvent<SaveResultDetail>).detail;
      if (pendingVarRef.current) {
        const resolve = pendingVarRef.current;
        pendingVarRef.current = null;
        resolve(detail);
      }
    };

    window.addEventListener("sanra:product-save-result", onProductResult);
    window.addEventListener("sanra:variants-save-result", onVariantsResult);
    return () => {
      window.removeEventListener("sanra:product-save-result", onProductResult);
      window.removeEventListener("sanra:variants-save-result", onVariantsResult);
    };
  }, []);

  function awaitEvent(
    ref: React.MutableRefObject<((res: SaveResultDetail) => void) | null>,
    timeoutMs = 20_000
  ): Promise<SaveResultDetail | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (ref.current) {
          ref.current = null;
          resolve(null);
        }
      }, timeoutMs);
      ref.current = (detail) => {
        clearTimeout(timer);
        resolve(detail);
      };
    });
  }

  async function triggerSaveAll() {
    if (saving) return;
    const prodForm = document.getElementById("admin-product-main-form") as HTMLFormElement | null;
    const varSaveBtn = document.getElementById("admin-save-variants-btn") as HTMLButtonElement | null;

    if (!prodForm && !varSaveBtn) {
      setStatus({ kind: "err", text: "No editable product form found on this page." });
      return;
    }

    setSaving(true);
    try {
      // 1. Validate & save product details FIRST to avoid racing with variant metadata sync.
      if (prodForm) {
        if (!prodForm.checkValidity()) {
          prodForm.reportValidity();
          setStatus({ kind: "err", text: "Please fix highlighted product fields before saving." });
          return;
        }
        setStatus({ kind: "idle", text: "Saving product details..." });
        const prodPromise = awaitEvent(pendingProdRef);
        prodForm.requestSubmit();
        const prodResult = await prodPromise;
        if (prodResult && !prodResult.ok) {
          setStatus({
            kind: "err",
            text: prodResult.error || "Unable to save product details.",
          });
          return;
        }
      }

      // 2. Then save all variant prices & publish states cleanly.
      if (varSaveBtn && !varSaveBtn.disabled) {
        setStatus({ kind: "idle", text: "Saving variant prices and availability..." });
        const varPromise = awaitEvent(pendingVarRef);
        varSaveBtn.click();
        const varResult = await varPromise;
        if (varResult && !varResult.ok) {
          setStatus({
            kind: "err",
            text: varResult.error || "Product details saved, but variant prices failed.",
          });
          return;
        }
      }

      setStatus({ kind: "ok", text: "All changes saved successfully." });
    } finally {
      pendingProdRef.current = null;
      pendingVarRef.current = null;
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
      <div
        aria-live="polite"
        className={`text-xs ${
          status.kind === "err"
            ? "font-semibold text-red-700"
            : status.kind === "ok"
              ? "font-semibold text-emerald-700"
              : "text-neutral-600"
        }`}
      >
        {status.text}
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
          disabled={saving}
          onClick={triggerSaveAll}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-bold text-white hover:bg-black cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {saving ? "Saving…" : "Save All Changes"}
        </button>
      </div>
    </div>
  );
}
