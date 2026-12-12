import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, CheckCircle2, Printer } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatDateTimeKarachi, formatPkr } from "@/lib/format";
import {
  computeBiltyBalance,
  computeOwnedTripSettlement,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrangementBadge,
  DeliveryStatusBadge,
  PaymentStatusBadge,
  TripStatusBadge,
} from "@/components/status-badges";
import { ConfirmDeliveryPanel } from "@/components/confirm-delivery-panel";
import { DeliveryPhotoViewer } from "@/components/delivery-photo-viewer";
import { TripExpenseForm } from "@/components/trip-expense-form";
import { RemoveTripBookingButton } from "@/components/remove-trip-booking-button";
import { TripRouteTimeline } from "@/components/tms-visuals";
import type {
  Booking,
  DeliveryConfirmation,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
  TripExpense,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const { data: tripData } = await supabase
    .from("trips")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", id)
    .single();

  if (!tripData) {
    notFound();
  }
  const trip = tripData as Trip;

  const [
    { data: tbData },
    { data: paymentsData },
    { data: expensesData },
    { data: partiesData },
  ] = await Promise.all([
    supabase
      .from("trip_bookings")
      .select("*")
      .eq("organization_id", orgId)
      .eq("trip_id", trip.id)
      .eq("is_active", true)
      .order("stop_order", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .eq("trip_id", trip.id)
      .order("payment_date", { ascending: true }),
    supabase
      .from("trip_expenses")
      .select("*")
      .eq("organization_id", orgId)
      .eq("trip_id", trip.id)
      .order("expense_date", { ascending: true }),
    supabase.from("parties").select("*").eq("organization_id", orgId),
  ]);

  const tripBookings = (tbData ?? []) as TripBooking[];
  const bookingIds = tripBookings.map((x) => x.booking_id);
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));

  let bookings: Booking[] = [];
  let deliveries: DeliveryConfirmation[] = [];
  let allocations: PaymentAllocation[] = [];
  if (bookingIds.length > 0) {
    const [{ data: bData }, { data: dData }, { data: aData }] = await Promise.all([
      supabase.from("bookings").select("*").eq("organization_id", orgId).in("id", bookingIds),
      supabase
        .from("delivery_confirmations")
        .select("*")
        .eq("organization_id", orgId)
        .in("booking_id", bookingIds),
      supabase
        .from("payment_allocations")
        .select("*")
        .eq("organization_id", orgId)
        .in("booking_id", bookingIds),
    ]);
    bookings = (bData ?? []) as Booking[];
    deliveries = (dData ?? []) as DeliveryConfirmation[];
    allocations = (aData ?? []) as PaymentAllocation[];
  }

  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const deliveryByBookingId = new Map(deliveries.map((d) => [d.booking_id, d]));
  const payments = (paymentsData ?? []) as Payment[];
  const expenses = (expensesData ?? []) as TripExpense[];
  const commissionIds = getCommissionOnlyBookingIds([trip], tripBookings);

  // Hired trip hire paid vs due
  const hirePaidPaisa = payments
    .filter((p) => p.purpose === "truck_hire_payment")
    .reduce((sum, p) => sum + (p.is_reversal ? -p.amount_paisa : p.amount_paisa), 0);
  const hireDuePaisa = Math.max(0, trip.agreed_hire_paisa - hirePaidPaisa);

  // Commission received vs due
  const commReceivedPaisa = payments
    .filter((p) => p.purpose === "commission_receipt")
    .reduce((sum, p) => sum + (p.is_reversal ? -p.amount_paisa : p.amount_paisa), 0);
  const commDuePaisa = Math.max(0, trip.commission_paisa - commReceivedPaisa);

  // Owned trip settlement
  const ownedSettlement = computeOwnedTripSettlement({
    tripId: trip.id,
    payments,
    expenses,
  });

  const truckOwner = trip.truck_owner_party_id ? partyById.get(trip.truck_owner_party_id) : null;
  const commPayer = trip.commission_payer_party_id
    ? partyById.get(trip.commission_payer_party_id)
    : null;

  const routeStopSummaries = tripBookings
    .map((tb) => {
      const booking = bookingById.get(tb.booking_id);
      if (!booking) return null;
      return {
        bookingId: booking.id,
        biltyNumber: booking.bilty_number,
        stopOrder: tb.stop_order,
        stopCity: tb.stop_city,
        delivered: booking.delivery_status === "delivered",
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/trips"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dispatch &amp; Trips
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
              {trip.trip_number}
            </h1>
            <span dir="ltr" className="truck-plate text-sm">
              {trip.truck_number}
            </span>
            <ArrangementBadge arrangement={trip.arrangement} locale={ctx.locale} />
            <TripStatusBadge status={trip.status} locale={ctx.locale} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateKarachi(trip.trip_date)} · Driver: {trip.driver_name}
            {trip.driver_phone ? ` (${trip.driver_phone})` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/trips/${trip.id}/print`}>
              <Printer className="h-4 w-4" />
              Print Challan / Manifest
            </Link>
          </Button>
          {trip.arrangement === "hired" && trip.truck_owner_party_id && (
            <Button asChild>
              <Link
                href={`/payments/new?purpose=truck_hire_payment&party_id=${trip.truck_owner_party_id}&trip_id=${trip.id}`}
              >
                <Banknote className="h-4 w-4" />
                Pay Truck Owner (Malik)
              </Link>
            </Button>
          )}
          {trip.arrangement === "owned" && (
            <>
              <Button asChild>
                <Link
                  href={`/payments/new?purpose=driver_advance&trip_id=${trip.id}${trip.driver_party_id ? `&party_id=${trip.driver_party_id}` : ""}`}
                >
                  Issue Driver Advance
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link
                  href={`/payments/new?purpose=driver_advance_return&trip_id=${trip.id}${trip.driver_party_id ? `&party_id=${trip.driver_party_id}` : ""}`}
                >
                  Record Returned Cash
                </Link>
              </Button>
            </>
          )}
          {trip.arrangement === "commission" && (
            <Button asChild>
              <Link
                href={`/payments/new?purpose=commission_receipt&trip_id=${trip.id}${trip.commission_payer_party_id ? `&party_id=${trip.commission_payer_party_id}` : ""}`}
              >
                <Banknote className="h-4 w-4" />
                Receive Commission
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Visual Multi-Stop Route Progress Timeline */}
      <TripRouteTimeline
        origin={trip.route_origin}
        destination={trip.route_destination}
        stops={routeStopSummaries}
        locale={ctx.locale}
      />

      {/* Arrangement-Specific Financial Summary */}
      {trip.arrangement === "hired" && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Truck Owner (Malik)</CardDescription>
              <CardTitle className="text-lg">
                {truckOwner ? (
                  <Link href={`/khata/${truckOwner.id}`} className="text-primary hover:underline">
                    {truckOwner.name}
                  </Link>
                ) : (
                  "—"
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="tabular-nums text-xs text-muted-foreground">
              Agreed Hire: <strong>{formatPkr(trip.agreed_hire_paisa)}</strong>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Paid to Truck Owner</CardDescription>
              <CardTitle className="tabular-nums text-2xl text-emerald-700">
                {formatPkr(hirePaidPaisa)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Hire Balance Due</CardDescription>
              <CardTitle className="tabular-nums text-2xl text-sky-800">
                {formatPkr(hireDuePaisa)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      {trip.arrangement === "commission" && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Agreed Organization Commission</CardDescription>
              <CardTitle className="tabular-nums text-2xl">
                {formatPkr(trip.commission_paisa)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Payer: {commPayer?.name ?? "—"} · Customer pays truck owner directly for freight.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Commission Received</CardDescription>
              <CardTitle className="tabular-nums text-2xl text-emerald-700">
                {formatPkr(commReceivedPaisa)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Commission Due</CardDescription>
              <CardTitle className="tabular-nums text-2xl text-amber-700">
                {formatPkr(commDuePaisa)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      {trip.arrangement === "owned" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Driver Advances Issued</CardDescription>
                <CardTitle className="tabular-nums text-xl">
                  {formatPkr(ownedSettlement.driverAdvancesIssuedPaisa)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Driver Advance Outstanding</CardDescription>
                <CardTitle className="tabular-nums text-xl text-amber-700">
                  {formatPkr(ownedSettlement.driverAdvanceOutstandingPaisa)}
                </CardTitle>
              </CardHeader>
              <CardContent className="tabular-nums text-xs text-muted-foreground">
                Settled by expenses: {formatPkr(ownedSettlement.expensesFromAdvancePaisa)} · Cash
                returned: {formatPkr(ownedSettlement.driverCashReturnedPaisa)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Trip Expenses</CardDescription>
                <CardTitle className="tabular-nums text-xl">
                  {formatPkr(ownedSettlement.totalOperatingExpensesPaisa)}
                </CardTitle>
              </CardHeader>
              <CardContent className="tabular-nums text-xs text-muted-foreground">
                From advance + direct organization payouts (no double counting)
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Net Cash Outflow</CardDescription>
                <CardTitle className="tabular-nums text-xl">
                  {formatPkr(ownedSettlement.netCashOutflowPaisa)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Owned-Gaari Trip Expenses &amp; Advance Settlement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <TripExpenseForm tripId={trip.id} />
              {expenses.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Description</th>
                        <th className="py-2 pr-3">Funded From</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {expenses.map((ex) => (
                        <tr key={ex.id}>
                          <td className="py-2 pr-3">{formatDateKarachi(ex.expense_date)}</td>
                          <td className="py-2 pr-3 capitalize">{ex.category.replace("_", " ")}</td>
                          <td className="py-2 pr-3">{ex.description}</td>
                          <td className="py-2 pr-3 text-xs">
                            {ex.funding_source === "driver_advance"
                              ? "Driver Advance"
                              : "Organization Direct"}
                          </td>
                          <td className="tabular-nums py-2 text-right font-semibold">
                            {formatPkr(ex.amount_paisa)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Manifest & Individual Delivery Confirmations */}
      <Card>
        <CardHeader>
          <CardTitle>
            {ctx.labels.bilties} on This Gaari ({tripBookings.length} stops)
          </CardTitle>
          <CardDescription>
            Delivering one booking leaves the others in transit. Delivery and payment statuses stay
            independent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {tripBookings.map((tb) => {
            const booking = bookingById.get(tb.booking_id);
            if (!booking) return null;
            const receiver = partyById.get(booking.receiver_party_id);
            const payer = partyById.get(booking.payer_party_id);
            const delivery = deliveryByBookingId.get(booking.id);
            const bal = computeBiltyBalance(booking, allocations, commissionIds);

            return (
              <div
                key={tb.id}
                id={`stop-${booking.id}`}
                className={`space-y-3 rounded-xl border border-l-4 bg-white p-4 shadow-sm ${
                  booking.delivery_status === "delivered"
                    ? "border-l-emerald-500"
                    : "border-l-sky-500"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                        Stop {tb.stop_order}: {tb.stop_city}
                      </span>
                      <Link
                        href={`/bilties/${booking.id}`}
                        className="font-mono text-base font-bold text-emerald-700 hover:underline"
                      >
                        {booking.bilty_number}
                      </Link>
                      <DeliveryStatusBadge status={booking.delivery_status} locale={ctx.locale} />
                      <PaymentStatusBadge status={bal.paymentStatus} locale={ctx.locale} />
                    </div>
                    <p className="mt-1 text-sm">
                      {booking.origin} → {booking.destination} · {booking.package_count} pkg (
                      {booking.goods_description})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Receiver: {receiver?.name ?? "—"} · Payer: {payer?.name ?? "—"} · Freight:{" "}
                      <strong className="tabular-nums text-foreground">
                        {formatPkr(booking.agreed_freight_paisa)}
                      </strong>
                      {!bal.isCommissionOnly && (
                        <>
                          {" "}
                          · Due:{" "}
                          <strong className="tabular-nums text-amber-700">
                            {formatPkr(bal.balanceDuePaisa)}
                          </strong>
                        </>
                      )}
                    </p>
                  </div>
                  {booking.delivery_status !== "delivered" && (
                    <RemoveTripBookingButton
                      tripId={trip.id}
                      bookingId={booking.id}
                      biltyNumber={booking.bilty_number}
                    />
                  )}
                </div>

                {delivery ? (
                  <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50/50 p-3 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4" />
                      Delivered to {delivery.receiver_name} on{" "}
                      {formatDateTimeKarachi(delivery.delivered_at)}
                    </div>
                    {delivery.notes && (
                      <p className="text-xs text-emerald-950">{delivery.notes}</p>
                    )}
                    {delivery.receipt_photo_path && (
                      <DeliveryPhotoViewer path={delivery.receipt_photo_path} />
                    )}
                  </div>
                ) : (
                  <ConfirmDeliveryPanel
                    bookingId={booking.id}
                    biltyNumber={booking.bilty_number}
                    defaultReceiverName={receiver?.name ?? ""}
                  />
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
