import { STAGE_LABELS, type Stage } from "./types";

const TRACKING_URL = "https://sanraliving.com/track";

export function trackingShareText(code: string): string {
  return `Tracking code: ${code}\nTrack: ${TRACKING_URL}`;
}

export function trackingWhatsAppUrl(code: string, customerPhone: string, stage: Stage): string {
  const phone = customerPhone.replace(/\D/g, "").slice(-10);
  const message = `Hi, your SANRA LIVING order ${code} is now ${STAGE_LABELS[stage]}. To track it, open ${TRACKING_URL} and enter your code with the last 4 digits of your phone.`;
  return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
}
