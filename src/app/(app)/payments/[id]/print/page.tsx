import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatDateTimeKarachi, formatPkr } from "@/lib/format";
import {
  computePaymentAllocationStatus,
  formatMethodLabel,
  formatPurposeLabel,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";
import type { Booking, Party, Payment, PaymentAllocation, Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrintablePaymentVoucherPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const { data: paymentData } = await supabase
    .from("payments")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", id)
    .single();

  if (!paymentData) {
    notFound();
  }
  const payment = paymentData as Payment;

  const [{ data: partyData }, { data: tripData }, { data: allocData }] = await Promise.all([
    payment.party_id
      ? supabase
          .from("parties")
          .select("*")
          .eq("organization_id", orgId)
          .eq("id", payment.party_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    payment.trip_id
      ? supabase
          .from("trips")
          .select("*")
          .eq("organization_id", orgId)
          .eq("id", payment.trip_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("payment_allocations")
      .select("*")
      .eq("organization_id", orgId)
      .eq("payment_id", payment.id),
  ]);

  const party = (partyData as Party | null) ?? null;
  const trip = (tripData as Trip | null) ?? null;
  const allocations = (allocData ?? []) as PaymentAllocation[];

  const bookingIds = [...new Set(allocations.map((a) => a.booking_id))];
  let bookingById = new Map<string, Booking>();
  if (bookingIds.length > 0) {
    const { data: bData } = await supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .in("id", bookingIds);
    bookingById = new Map(((bData ?? []) as Booking[]).map((b) => [b.id, b]));
  }

  const allocStatus = computePaymentAllocationStatus(payment, allocations);
  const voucherTitle = payment.is_reversal
    ? "Reversal Voucher / واؤچر منسوخی"
    : payment.direction === "receipt"
      ? "Cash / Bank Receipt (Rasid) / رسید وصولی"
      : "Payment Voucher (Rasid) / رسید ادائیگی";

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Button asChild variant="outline" size="sm">
          <Link href="/payments">
            <ArrowLeft className="h-4 w-4" /> Back to Payments
          </Link>
        </Button>
        <PrintButton label="Print / Save PDF Rasid" />
      </div>

      <div className="mx-auto max-w-2xl rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-950 shadow-sm print:max-w-none print:rounded-none print:border print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-xl font-extrabold uppercase tracking-wide">{ctx.organization.name}</h1>
            <p className="text-xs text-slate-700">{ctx.organization.adda_location}</p>
            {ctx.organization.phone && (
              <p className="text-xs font-semibold">Ph: {ctx.organization.phone}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {voucherTitle}
            </p>
            <p className="font-mono text-2xl font-extrabold">{payment.receipt_number}</p>
            <p className="text-xs">
              Date: <strong>{formatDateKarachi(payment.payment_date)}</strong>
            </p>
          </div>
        </div>

        {(payment.reversed_at || payment.is_reversal) && (
          <div className="mt-3 rounded border-2 border-red-700 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
            {payment.is_reversal
              ? `LINKED REVERSAL ENTRY — Reason: ${payment.reversal_reason ?? "Correction"}`
              : `REVERSED ON ${formatDateTimeKarachi(payment.reversed_at)} — Reason: ${payment.reversal_reason ?? "Correction"}`}
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-4 border border-slate-400 p-4 text-sm">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">
              {payment.direction === "receipt" ? "Received From" : "Paid To"}
            </p>
            <p className="text-base font-bold">{party?.name ?? "Organization / Cash Counter"}</p>
            {party?.phone && <p className="text-xs">Ph: {party.phone}</p>}
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase text-slate-600">Amount (PKR)</p>
            <p className="tabular-nums text-2xl font-extrabold">{formatPkr(payment.amount_paisa)}</p>
            <p className="text-xs font-semibold">{formatMethodLabel(payment.method)}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">Purpose</p>
            <p className="font-semibold">{formatPurposeLabel(payment.purpose)}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase text-slate-600">Reference / Trip</p>
            <p className="font-mono text-xs font-semibold">
              {[payment.reference_no, trip ? `${trip.trip_number} (${trip.truck_number})` : null]
                .filter(Boolean)
                .join(" · ") || "—"}
            </p>
          </div>
        </div>

        {allocations.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-bold uppercase text-slate-600">
              Applied to {ctx.labels.bilties}
            </p>
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-2.5 py-1.5 text-left">
                    {ctx.labels.biltyNumber}
                  </th>
                  <th className="border border-slate-400 px-2.5 py-1.5 text-left">Route</th>
                  <th className="border border-slate-400 px-2.5 py-1.5 text-right">Allocated</th>
                </tr>
              </thead>
              <tbody>
                {allocations.map((a) => {
                  const b = bookingById.get(a.booking_id);
                  return (
                    <tr key={a.id} className={a.is_reversed ? "line-through opacity-60" : ""}>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-mono font-bold">
                        {b?.bilty_number ?? "—"}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        {b ? `${b.origin} → ${b.destination}` : "—"}
                      </td>
                      <td className="tabular-nums border border-slate-400 px-2.5 py-1.5 text-right font-semibold">
                        {formatPkr(a.amount_paisa)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {allocStatus.unallocatedPaisa > 0 && (
              <p className="tabular-nums mt-1.5 text-right text-xs font-semibold">
                Remaining On Account (Unallocated): {formatPkr(allocStatus.unallocatedPaisa)}
              </p>
            )}
          </div>
        )}

        {payment.notes && (
          <p className="mt-3 text-xs text-slate-700">
            <strong>Notes:</strong> {payment.notes}
          </p>
        )}

        <div className="mt-10 grid grid-cols-2 gap-10 pt-6 text-center text-xs">
          <div className="border-t border-slate-700 pt-1">Munshi / Cashier Signature</div>
          <div className="border-t border-slate-700 pt-1">
            {payment.direction === "receipt" ? "Payer Signature" : "Receiver Signature"}
          </div>
        </div>
      </div>
    </div>
  );
}
