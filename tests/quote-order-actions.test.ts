import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, requireAdmin, redirect } = vi.hoisted(() => ({
  rpc: vi.fn(),
  requireAdmin: vi.fn(),
  redirect: vi.fn((path: string) => { throw new Error(path); }),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: () => ({ rpc }) }));

import {
  convertQuoteToOrderAction,
  negotiateQuoteItemAction,
} from "@/app/admin/(dashboard)/quotes/[id]/actions";

const quoteId = "9c64f616-6c6b-4d7c-b6cd-f6ec0d3bd707";
const itemId = "611c0968-9264-4d1e-bf3c-43bd6ede6156";
const orderId = "31ac4d9d-38c2-4574-8fa0-c86faee2a291";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ email: "admin@example.test" });
  rpc.mockResolvedValue({ data: orderId, error: null });
});

describe("quotation conversion actions", () => {
  it("requires an admin session before invoking the conversion transaction", async () => {
    requireAdmin.mockRejectedValueOnce(new Error("Unauthorized"));
    await expect(convertQuoteToOrderAction({}, form({ quote_id: quoteId }))).rejects.toThrow("Unauthorized");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("lets the database check the original contact and returns an actionable error if it is missing", async () => {
    const error = "Enter the customer’s valid 10-digit Indian mobile number for order tracking.";
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: error } });

    expect(await convertQuoteToOrderAction({}, form({ quote_id: quoteId }))).toEqual({ ok: false, error });
    expect(rpc).toHaveBeenCalledWith("admin_convert_quotation_to_order", {
      p_quote_id: quoteId, p_customer_name: null, p_customer_phone: null, p_actor: "admin@example.test",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects to the saved order for a successful conversion or retry", async () => {
    const details = form({
      quote_id: quoteId,
      customer_name: "  Quotation Contact  ",
      customer_phone: "+91 70000 00001",
    });
    await expect(convertQuoteToOrderAction({}, details)).rejects.toThrow(`/admin/orders/${orderId}`);
    expect(rpc).toHaveBeenCalledWith("admin_convert_quotation_to_order", expect.objectContaining({
      p_customer_name: "Quotation Contact", p_customer_phone: "+91 70000 00001",
    }));
  });

  it("rejects a blank negotiated price and preserves an explicitly entered zero", async () => {
    const details = { quote_id: quoteId, item_id: itemId, price_basis: "GST_EXCLUSIVE" };
    const blank = await negotiateQuoteItemAction({}, form({ ...details, negotiated_unit_price: "" }));
    expect(blank.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();

    const explicitZero = await negotiateQuoteItemAction({}, form({ ...details, negotiated_unit_price: "0" }));
    expect(explicitZero.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("admin_negotiate_quotation_item", expect.objectContaining({
      p_quote_id: quoteId, p_item_id: itemId, p_unit_price: 0, p_price_basis: "GST_EXCLUSIVE",
    }));
  });
});
