"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { IndianRupee, Loader2, Trash2 } from "lucide-react";
import AdminToast, { type ToastKind } from "@/components/admin/Toast";
import {
  deleteOrderPaymentAction,
  markAdvanceReceivedAction,
} from "@/app/admin/(dashboard)/orders/actions";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type AdminOrderPayment,
  type OrderActionResult,
} from "@/lib/admin/order-types";
import { formatINRExact } from "@/lib/format";
import { formatDateIST, todayInIST } from "@/lib/dates";

const initial: OrderActionResult = {};

function DeletePaymentButton({
  paymentId,
  amount,
  onToast,
}: {
  paymentId: string;
  amount: number;
  onToast: (kind: ToastKind, message: string) => void;
}) {
  const router = useRouter();
  const [, action, pending] = useActionState(
    async (previous: OrderActionResult, formData: FormData) => {
      const result = await deleteOrderPaymentAction(previous, formData);
      if (result.ok) {
        onToast("success", "Payment entry removed.");
        router.refresh();
      } else {
        onToast("error", result.error ?? "Unable to remove payment entry.");
      }
      return result;
    },
    initial
  );

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Remove payment of ${formatINRExact(amount)}? Total paid and balance due will be recalculated.`
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="payment_id" value={paymentId} />
      <button
        type="submit"
        disabled={pending}
        aria-label="Remove payment entry"
        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 text-[10px] font-bold uppercase tracking-wider text-red-700 hover:bg-red-50 disabled:opacity-40"
      >
        {pending ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Trash2 className="w-3 h-3" />
        )}
        Remove
      </button>
    </form>
  );
}

export default function OrderAdvanceForm({
  orderId,
  total,
  advance,
  balance,
  payments,
}: {
  orderId: string;
  total: number;
  advance: number;
  balance: number;
  payments: AdminOrderPayment[];
}) {
  const router = useRouter();
  const [toast, setToast] = useState<{ kind: ToastKind; message: string } | null>(
    null
  );

  const [, action, pending] = useActionState(
    async (previous: OrderActionResult, formData: FormData) => {
      const result = await markAdvanceReceivedAction(previous, formData);
      if (result.ok) {
        setToast({ kind: "success", message: "Payment recorded." });
        router.refresh();
      } else {
        setToast({
          kind: "error",
          message: result.error ?? "Unable to record payment.",
        });
      }
      return result;
    },
    initial
  );

  const ledgerSum = Math.round(
    payments.reduce((sum, item) => sum + Number(item.amount), 0) * 100
  ) / 100;
  const legacyDiff = Math.round((advance - ledgerSum) * 100) / 100;

  return (
    <section className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-100">
        <h2 className="text-sm font-bold text-[#111111]">
          Commercials &amp; Payment History
        </h2>
        <p className="text-[11px] text-neutral-500 mt-1">
          Money values and payment records are strictly visible in admin only.
        </p>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200">
            <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">
              Order Total
            </p>
            <p className="text-sm font-black text-neutral-900 mt-0.5 tabular-nums">
              {formatINRExact(total)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200">
            <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">
              Total Paid
            </p>
            <p className="text-sm font-black text-neutral-900 mt-0.5 tabular-nums">
              {formatINRExact(advance)}
            </p>
          </div>
          <div
            className={`p-3 rounded-lg border ${
              balance === 0
                ? "bg-emerald-50 border-emerald-200"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <p
              className={`text-[9px] font-bold uppercase tracking-wider ${
                balance === 0 ? "text-emerald-700" : "text-amber-800"
              }`}
            >
              Remaining Balance
            </p>
            <p
              className={`text-sm font-black mt-0.5 tabular-nums ${
                balance === 0 ? "text-emerald-900" : "text-amber-950"
              }`}
            >
              {formatINRExact(balance)}
            </p>
          </div>
        </div>

        <form action={action} className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 space-y-3">
          <input type="hidden" name="order_id" value={orderId} />
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">
            Record a payment
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Payment Date (IST)
              </span>
              <input
                name="payment_date"
                type="date"
                defaultValue={todayInIST()}
                required
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Amount (₹)
              </span>
              <input
                name="amount"
                type="number"
                min="0.01"
                max={balance > 0 ? balance : undefined}
                step="0.01"
                required
                placeholder="Amount"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Method
              </span>
              <select
                name="method"
                defaultValue="UPI"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Reference (UTR / Receipt)
              </span>
              <input
                name="reference"
                maxLength={120}
                placeholder="UPI / NEFT / Receipt #"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="space-y-1 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Note (optional)
              </span>
              <input
                name="note"
                maxLength={300}
                placeholder="e.g. 50% booking advance"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
              />
            </label>

            <button
              type="submit"
              disabled={pending || balance <= 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111111] text-white text-[10px] font-bold uppercase tracking-wider hover:bg-black disabled:bg-neutral-400 shrink-0"
            >
              {pending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <IndianRupee className="w-3.5 h-3.5" />
              )}
              {balance <= 0 ? "Fully Paid" : "Record Payment"}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Payment Ledger
            </p>
            <p className="text-[11px] font-semibold text-neutral-600">
              {payments.length} {payments.length === 1 ? "entry" : "entries"}
            </p>
          </div>

          {payments.length === 0 && legacyDiff <= 0 ? (
            <p className="text-[11px] text-neutral-500 py-2">
              No payments recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-neutral-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">Date</th>
                    <th className="px-3 py-2.5 font-bold">Method</th>
                    <th className="px-3 py-2.5 font-bold">Reference</th>
                    <th className="px-3 py-2.5 font-bold">Amount</th>
                    <th className="px-3 py-2.5 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {payments.map((payment) => (
                    <tr key={payment.id} className="bg-white">
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-neutral-800">
                        {formatDateIST(payment.payment_date)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 text-[10px] font-bold uppercase tracking-wider text-neutral-700">
                          {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-neutral-700">
                        <span className="font-mono text-[11px]">
                          {payment.reference || "—"}
                        </span>
                        {payment.note && (
                          <span className="block text-[10px] text-neutral-500">
                            {payment.note}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-neutral-900 tabular-nums whitespace-nowrap">
                        {formatINRExact(Number(payment.amount))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <DeletePaymentButton
                          paymentId={payment.id}
                          amount={Number(payment.amount)}
                          onToast={(kind, message) => setToast({ kind, message })}
                        />
                      </td>
                    </tr>
                  ))}
                  {legacyDiff > 0 && (
                    <tr className="bg-neutral-50/60">
                      <td className="px-3 py-2.5 text-neutral-500">—</td>
                      <td className="px-3 py-2.5">
                        <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                          Opening Balance
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-neutral-500">
                        Recorded prior to payment ledger
                      </td>
                      <td className="px-3 py-2.5 font-bold text-neutral-800 tabular-nums">
                        {formatINRExact(legacyDiff)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[10px] text-neutral-400">
                        —
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <AdminToast
          kind={toast.kind}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </section>
  );
}
