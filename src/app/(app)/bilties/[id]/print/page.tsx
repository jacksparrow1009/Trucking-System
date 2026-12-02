import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOfficeContext } from "@/lib/office-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrintableBiltyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireOfficeContext();
  const supabase = await createServerSupabaseClient();
  const officeId = ctx.office.id;

  const { data: bookingData } = await supabase
    .from("bookings")
    .select("*")
    .eq("office_id", officeId)
    .eq("id", id)
    .single();

  if (!bookingData) {
    notFound();
  }
  const booking = bookingData as Booking;

  const [{ data: partiesData }, { data: tbData }, { data: allocData }] = await Promise.all([
    supabase
      .from("parties")
      .select("*")
      .eq("office_id", officeId)
      .in("id", [booking.sender_party_id, booking.receiver_party_id, booking.payer_party_id]),
    supabase
      .from("trip_bookings")
      .select("*")
      .eq("office_id", officeId)
      .eq("booking_id", booking.id)
      .eq("is_active", true),
    supabase
      .from("payment_allocations")
      .select("*")
      .eq("office_id", officeId)
      .eq("booking_id", booking.id),
  ]);

  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));
  const tripBookings = (tbData ?? []) as TripBooking[];
  let activeTrip: Trip | null = null;
  if (tripBookings[0]) {
    const { data: t } = await supabase
      .from("trips")
      .select("*")
      .eq("office_id", officeId)
      .eq("id", tripBookings[0].trip_id)
      .maybeSingle();
    activeTrip = (t as Trip | null) ?? null;
  }

  const commissionIds = getCommissionOnlyBookingIds(activeTrip ? [activeTrip] : [], tripBookings);
  const balance = computeBiltyBalance(
    booking,
    (allocData ?? []) as PaymentAllocation[],
    commissionIds
  );

  const sender = partyById.get(booking.sender_party_id);
  const receiver = partyById.get(booking.receiver_party_id);
  const payer = partyById.get(booking.payer_party_id);

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Button asChild variant="outline">
          <Link href={`/bilties/${booking.id}`}>
            <ArrowLeft className="h-4 w-4" /> Back to {ctx.labels.bilty}
          </Link>
        </Button>
        <PrintButton label={`Print / Save PDF ${ctx.labels.bilty}`} />
      </div>

      {/* Clean Printable Bilty Document */}
      <div className="mx-auto max-w-3xl rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-950 shadow-sm print:max-w-none print:rounded-none print:border print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-2xl font-extrabold uppercase tracking-wide">{ctx.office.name}</h1>
            <p className="text-xs font-medium text-slate-700">{ctx.office.adda_location}</p>
            {ctx.office.address && <p className="text-xs text-slate-600">{ctx.office.address}</p>}
            {ctx.office.phone && <p className="text-xs font-semibold">Ph: {ctx.office.phone}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {ctx.labels.biltyNumber}
            </p>
            <p className="font-mono text-2xl font-extrabold">{booking.bilty_number}</p>
            <p className="text-xs font-medium">
              Date: <strong>{formatDateKarachi(booking.booking_date)}</strong>
            </p>
          </div>
        </div>

        <p className="mt-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-700">
          {ctx.labels.printHeaderNote}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-4 border border-slate-400 p-3 text-sm">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">
              {ctx.labels.senderLabel}
            </p>
            <p className="font-bold">{sender?.name ?? "—"}</p>
            {(booking.sender_phone || sender?.phone) && (
              <p className="text-xs">Ph: {booking.sender_phone || sender?.phone}</p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">
              {ctx.labels.receiverLabel}
            </p>
            <p className="font-bold">{receiver?.name ?? "—"}</p>
            {(booking.receiver_phone || receiver?.phone) && (
              <p className="text-xs">Ph: {booking.receiver_phone || receiver?.phone}</p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">From → To</p>
            <p className="font-bold">
              {booking.origin} → {booking.destination}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-600">
              {ctx.labels.gaariNumber}
            </p>
            <p className="font-mono font-bold">
              {activeTrip ? `${activeTrip.truck_number} (${activeTrip.driver_name})` : "To be dispatched"}
            </p>
          </div>
        </div>

        <table className="mt-4 w-full border-collapse border border-slate-500 text-sm">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-500 px-3 py-2 text-left">
                {ctx.labels.packagesLabel}
              </th>
              <th className="border border-slate-500 px-3 py-2 text-left">
                {ctx.labels.goodsLabel}
              </th>
              <th className="border border-slate-500 px-3 py-2 text-right">Weight (kg)</th>
              <th className="border border-slate-500 px-3 py-2 text-right">
                {ctx.labels.freightLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-500 px-3 py-4 align-top font-semibold">
                {booking.package_count}
              </td>
              <td className="border border-slate-500 px-3 py-4 align-top">
                <p className="font-semibold">{booking.goods_description}</p>
                {booking.notes && <p className="mt-1 text-xs text-slate-600">{booking.notes}</p>}
              </td>
              <td className="tabular-nums border border-slate-500 px-3 py-4 text-right align-top">
                {booking.weight_kg ?? "—"}
              </td>
              <td className="tabular-nums border border-slate-500 px-3 py-4 text-right align-top text-base font-extrabold">
                {formatPkr(booking.agreed_freight_paisa)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div className="rounded border border-slate-400 p-3">
            <p className="text-[11px] font-bold uppercase text-slate-600">
              {ctx.labels.payerLabel}
            </p>
            <p className="font-bold">
              {payer?.name ?? "—"} ({booking.payer_role})
            </p>
            <p className="mt-1 text-xs">
              Delivery Status: <strong className="uppercase">{booking.delivery_status.replace("_", " ")}</strong>
            </p>
          </div>
          <div className="rounded border border-slate-400 p-3 text-right">
            {balance.isCommissionOnly ? (
              <p className="text-xs font-semibold">
                Commission Arrangement — Freight payable directly to truck owner.
              </p>
            ) : (
              <div className="tabular-nums space-y-1">
                <div className="flex justify-between">
                  <span>Agreed Freight:</span>
                  <strong>{formatPkr(balance.agreedFreightPaisa)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Received / Paid:</span>
                  <span>{formatPkr(balance.allocatedPaisa)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-1 text-base font-extrabold">
                  <span>Balance Due:</span>
                  <span>{formatPkr(balance.balanceDuePaisa)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-6 pt-6 text-center text-xs">
          <div className="border-t border-slate-700 pt-1">Booking Clerk / Munshi</div>
          <div className="border-t border-slate-700 pt-1">Driver Signature</div>
          <div className="border-t border-slate-700 pt-1">Receiver Signature</div>
        </div>

        <p className="mt-5 border-t border-slate-300 pt-2 text-center text-[11px] text-slate-600">
          {ctx.labels.printFooterNote}
        </p>
      </div>
    </div>
  );
}
