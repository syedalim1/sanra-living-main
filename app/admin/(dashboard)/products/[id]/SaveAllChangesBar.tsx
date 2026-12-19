"use client";

import { useEffect, useRef, useState } from "react";
import { Save, ExternalLink, Loader2 } from "lucide-react";

type SaveResultDetail = { ok: boolean; error?: string; message?: string };

export default function SaveAllChangesBar({
  previewUrl,
  sticky = false,
}: {
  previewUrl: string;
  sticky?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [matrixDirtyCount, setMatrixDirtyCount] = useState(0);
  const [productDirty, setProductDirty] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; text: string }>({
    kind: "idle",
    text: "All changes synced.",
  });
  const pendingProdRef = useRef<((res: SaveResultDetail) => void) | null>(null);
  const pendingVarRef = useRef<((res: SaveResultDetail) => void) | null>(null);
  const hasUnsaved = productDirty || matrixDirtyCount > 0;

  useEffect(() => {
    const onProductResult = (event: Event) => {
      const detail = (event as CustomEvent<SaveResultDetail>).detail;
      if (detail?.ok) setProductDirty(false);
      if (pendingProdRef.current) {
        const resolve = pendingProdRef.current;
        pendingProdRef.current = null;
        resolve(detail);
      }
    };
    const onVariantsResult = (event: Event) => {
      const detail = (event as CustomEvent<SaveResultDetail>).detail;
      if (detail?.ok) setMatrixDirtyCount(0);
      if (pendingVarRef.current) {
        const resolve = pendingVarRef.current;
        pendingVarRef.current = null;
        resolve(detail);
      }
    };
    const onDirty = (event: Event) => {
      const detail = (event as CustomEvent<{ matrixDirtyCount?: number }>).detail;
      if (typeof detail?.matrixDirtyCount === "number") {
        setMatrixDirtyCount(detail.matrixDirtyCount);
        setStatus(
          detail.matrixDirtyCount > 0
            ? { kind: "idle", text: `${detail.matrixDirtyCount} unsaved price edit(s).` }
            : { kind: "idle", text: "Unsaved product changes." }
        );
      }
    };
    const onFormMutate = () => {
      setProductDirty(true);
      setStatus((prev) =>
        prev.kind === "err" ? prev : { kind: "idle", text: "Unsaved product changes." }
      );
    };

    const prodForm = document.getElementById("admin-product-main-form");
    prodForm?.addEventListener("input", onFormMutate);
    prodForm?.addEventListener("change", onFormMutate);
    window.addEventListener("sanra:product-save-result", onProductResult);
    window.addEventListener("sanra:variants-save-result", onVariantsResult);
    window.addEventListener("sanra:editor-dirty", onDirty);
    return () => {
      prodForm?.removeEventListener("input", onFormMutate);
      prodForm?.removeEventListener("change", onFormMutate);
      window.removeEventListener("sanra:product-save-result", onProductResult);
      window.removeEventListener("sanra:variants-save-result", onVariantsResult);
      window.removeEventListener("sanra:editor-dirty", onDirty);
    };
  }, []);

  useEffect(() => {
    if (!hasUnsaved) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [hasUnsaved]);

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
    const matrixSaveBtn = document.getElementById("admin-save-matrix-btn") as HTMLButtonElement | null;
    const varSaveBtn = document.getElementById("admin-save-variants-btn") as HTMLButtonElement | null;

    if (!prodForm && !matrixSaveBtn && !varSaveBtn) {
      setStatus({ kind: "err", text: "No editable product form found." });
      return;
    }

    setSaving(true);
    try {
      // 1. Validate & save product details + photos FIRST.
      if (prodForm) {
        if (!prodForm.checkValidity()) {
          prodForm.reportValidity();
          setStatus({ kind: "err", text: "Fix highlighted product fields before saving." });
          return;
        }
        setStatus({ kind: "idle", text: "Saving product info…" });
        const prodPromise = awaitEvent(pendingProdRef);
        prodForm.requestSubmit();
        const prodResult = await prodPromise;
        if (prodResult && !prodResult.ok) {
          setStatus({
            kind: "err",
            text: prodResult.error || "Failed to save product info.",
          });
          return;
        }
      }

      // 2. Save matrix prices (if dirty).
      const priceBtn = matrixSaveBtn && !matrixSaveBtn.disabled ? matrixSaveBtn : null;
      if (priceBtn) {
        setStatus({ kind: "idle", text: "Saving matrix prices…" });
        const varPromise = awaitEvent(pendingVarRef);
        priceBtn.click();
        const varResult = await varPromise;
        if (varResult && !varResult.ok) {
          setStatus({
            kind: "err",
            text: varResult.error || "Product info saved, but prices failed.",
          });
          return;
        }
      }

      setProductDirty(false);
      setMatrixDirtyCount(0);
      setStatus({ kind: "ok", text: "Saved successfully." });
    } finally {
      pendingProdRef.current = null;
      pendingVarRef.current = null;
      setSaving(false);
    }
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${
        hasUnsaved ? "border-amber-300 bg-amber-50" : "border-neutral-200 bg-white"
      } ${
        sticky
          ? "fixed lg:static inset-x-3 bottom-[68px] z-30 shadow-lg lg:shadow-none"
          : ""
      }`}
    >
      <div
        aria-live="polite"
        className={`text-xs truncate ${
          status.kind === "err"
            ? "font-semibold text-red-700"
            : status.kind === "ok"
              ? "font-semibold text-emerald-700"
              : hasUnsaved
                ? "font-semibold text-amber-900"
                : "text-neutral-500"
        }`}
      >
        {status.kind === "idle" && !hasUnsaved ? "All changes synced." : status.text}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
        >
          <ExternalLink className="size-3.5" />
          <span className="hidden sm:inline">Preview</span>
        </a>
        <button
          type="button"
          disabled={saving}
          onClick={triggerSaveAll}
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </div>
  );
}
