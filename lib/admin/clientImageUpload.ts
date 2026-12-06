"use client";

import { compressImage } from "@/lib/imageCompression";

export type UploadStage =
  | "preparing"
  | "compressing"
  | "uploading"
  | "watermarking"
  | "uploaded"
  | "failed"
  | "cancelled";

export type UploadKind =
  | "ms-main"
  | "ss-main"
  | "ms-gallery"
  | "ss-gallery"
  | "gallery"
  | "top-wood"
  | "top-stone";

export interface UploadTaskOptions {
  file: File;
  sku: string;
  kind: UploadKind;
  maxDimension?: number;
  quality?: number;
  signal?: AbortSignal;
  onStage?: (stage: UploadStage) => void;
  onProgress?: (pct: number) => void;
}

export interface UploadTaskResult {
  url: string;
  originalSize: number;
  uploadedSize: number;
  deduplicated: boolean;
}

const sessionHashCache = new Map<string, string>();

async function computeFileHash(file: File): Promise<string | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  try {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

function postFormWithProgress(
  url: string,
  formData: FormData,
  signal: AbortSignal | undefined,
  onProgress: ((pct: number) => void) | undefined,
  onUploadComplete: (() => void) | undefined
): Promise<{ ok: boolean; url?: string; error?: string; status: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);

    const abortHandler = () => {
      xhr.abort();
      reject(new DOMException("Upload cancelled", "AbortError"));
    };

    if (signal) {
      if (signal.aborted) {
        abortHandler();
        return;
      }
      signal.addEventListener("abort", abortHandler, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.upload.onload = () => {
      onProgress?.(100);
      onUploadComplete?.();
    };

    xhr.onload = () => {
      if (signal) signal.removeEventListener("abort", abortHandler);
      try {
        const data = JSON.parse(xhr.responseText || "{}") as {
          ok?: boolean;
          url?: string;
          error?: string;
        };
        resolve({ ...data, ok: Boolean(data.ok), status: xhr.status });
      } catch {
        resolve({
          ok: false,
          error: "Invalid server response.",
          status: xhr.status,
        });
      }
    };

    xhr.onerror = () => {
      if (signal) signal.removeEventListener("abort", abortHandler);
      reject(new Error("Network error during upload."));
    };

    xhr.send(formData);
  });
}

export async function uploadProductImageImmediate(
  options: UploadTaskOptions
): Promise<UploadTaskResult> {
  const {
    file,
    sku,
    kind,
    maxDimension = 1600,
    quality = 0.87,
    signal,
    onStage,
    onProgress,
  } = options;

  if (signal?.aborted) {
    throw new DOMException("Upload cancelled", "AbortError");
  }

  onStage?.("preparing");
  const hash = await computeFileHash(file);
  const cacheKey = hash ? `${kind}:${hash}` : null;
  if (cacheKey && sessionHashCache.has(cacheKey)) {
    onProgress?.(100);
    onStage?.("uploaded");
    return {
      url: sessionHashCache.get(cacheKey)!,
      originalSize: file.size,
      uploadedSize: file.size,
      deduplicated: true,
    };
  }

  if (signal?.aborted) {
    throw new DOMException("Upload cancelled", "AbortError");
  }

  onStage?.("compressing");
  const compressed = await compressImage(file, {
    maxDimension,
    quality,
    minBytes: 80 * 1024,
  });

  const maxAttempts = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Upload cancelled", "AbortError");
    }

    onStage?.("uploading");
    onProgress?.(0);

    const body = new FormData();
    body.set("file", compressed.file);
    body.set("sku", sku || "DRAFT");
    body.set("kind", kind);

    try {
      const res = await postFormWithProgress(
        "/api/admin/products/upload-image",
        body,
        signal,
        onProgress,
        () => onStage?.("watermarking")
      );

      if (res.ok && res.url) {
        if (cacheKey) sessionHashCache.set(cacheKey, res.url);
        onStage?.("uploaded");
        return {
          url: res.url,
          originalSize: compressed.originalSize,
          uploadedSize: compressed.compressedSize,
          deduplicated: false,
        };
      }

      // Do not retry 4xx validation/auth errors
      if (res.status >= 400 && res.status < 500) {
        throw new Error(res.error || "Image upload rejected.");
      }

      lastError = new Error(res.error || "Temporary server error.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        onStage?.("cancelled");
        throw error;
      }
      lastError = error instanceof Error ? error : new Error("Upload failed.");
      // If it was a 4xx thrown above, rethrow immediately
      if (lastError.message === "Image upload rejected." || lastError.message === "Unauthorized.") {
        onStage?.("failed");
        throw lastError;
      }
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }

  onStage?.("failed");
  throw lastError ?? new Error("Upload failed after retries.");
}

export async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  concurrency = 3
): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = new Array(tasks.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < tasks.length) {
      const current = nextIndex++;
      try {
        const value = await tasks[current]();
        results[current] = { status: "fulfilled", value };
      } catch (reason) {
        results[current] = { status: "rejected", reason };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}
