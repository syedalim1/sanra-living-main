export const IST_TIMEZONE = "Asia/Kolkata";

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = DATE_ONLY_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in Indian Standard Time (Asia/Kolkata).
 */
export function todayInIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Formats either a YYYY-MM-DD calendar date or a full timestamp in Indian Standard Time.
 */
export function formatDateIST(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (typeof value === "string" && isValidIsoDate(value.trim())) {
    const [, y, m, d] = DATE_ONLY_RE.exec(value.trim())!;
    const noonUtc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 6, 30, 0));
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(noonUtc);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeIST(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/**
 * Calculates warranty expiry date from the actual recorded handover date (YYYY-MM-DD, IST calendar).
 * Clamps Feb 29 to Feb 28 in non-leap expiry years.
 */
export function calculateWarrantyExpiryIST(
  handoverDate: string | null | undefined,
  warrantyYears: number
): string | null {
  if (!isValidIsoDate(handoverDate)) return null;
  if (!Number.isInteger(warrantyYears) || warrantyYears < 0 || warrantyYears > 50) return null;

  const [, yStr, mStr, dStr] = DATE_ONLY_RE.exec(handoverDate.trim())!;
  const targetYear = Number(yStr) + warrantyYears;
  const month = Number(mStr);
  const originalDay = Number(dStr);

  // Last valid day of target month (day 0 of next month)
  const maxDayInMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const clampedDay = Math.min(originalDay, maxDayInMonth);

  return `${String(targetYear).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}
