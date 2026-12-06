import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import { hashIp } from "@/lib/tracking/ip";

export interface SharedRateLimitInput {
  scope: string;
  ip: string;
  limit: number;
  windowMs: number;
  failClosed?: boolean;
}

export type SharedRateLimitStatus = "allowed" | "limited" | "unavailable";

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function checkMemoryPreLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = memoryBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    if (memoryBuckets.size > 2000) memoryBuckets.clear();
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function rateLimitKey(scope: string, ip: string): string {
  return `${scope}:${hashIp(ip)}`;
}

export async function checkSharedRateLimitStatus({
  scope,
  ip,
  limit,
  windowMs,
}: SharedRateLimitInput): Promise<SharedRateLimitStatus> {
  const key = rateLimitKey(scope, ip);
  if (!checkMemoryPreLimit(key, limit, windowMs)) {
    return "limited";
  }

  try {
    const db = createServerClient();
    const { data, error } = await db.rpc("check_rate_limit", {
      p_key: key,
      p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000)),
      p_limit: limit,
    });

    if (error) return "unavailable";

    const row = Array.isArray(data) ? data[0] : data;
    return row?.allowed ? "allowed" : "limited";
  } catch {
    return "unavailable";
  }
}

export async function checkSharedRateLimit({
  scope,
  ip,
  limit,
  windowMs,
  failClosed = false,
}: SharedRateLimitInput): Promise<boolean> {
  const status = await checkSharedRateLimitStatus({
    scope,
    ip,
    limit,
    windowMs,
  });

  if (status === "unavailable") return !failClosed;
  return status === "allowed";
}

export async function resetSharedRateLimit(
  scope: string,
  ip: string
): Promise<void> {
  const key = rateLimitKey(scope, ip);
  memoryBuckets.delete(key);
  try {
    const db = createServerClient();
    await db.from("rate_limits").delete().eq("key", key);
  } catch {
    // Best effort. A failed reset must not expose or block the request.
  }
}
