import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, Printer, Truck } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatDateTimeKarachi, formatPkr } from "@/lib/format";
import {
  computeBiltyBalance,
  formatMethodLabel,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrangementBadge,
  DeliveryStatusBadge,
  PaymentStatusBadge,
} from "@/components/status-badges";
import { ConfirmDeliveryPanel } from "@/components/confirm-delivery-panel";
import { DeliveryPhotoViewer } from "@/components/delivery-photo-viewer";
import { CancelBiltyDialog } from "@/components/bilty-cancel-dialog";
import { WhatsAppShareButton } from "@/components/whatsapp-share-button";
import { ShipmentLifecycleStepper } from "@/components/tms-visuals";
import { buildBiltyWhatsAppMessage } from "@/lib/whatsapp";
import type {
  Booking,
  DeliveryConfirmation,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BiltyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const { data: bookingData } = await supabase
    .from("bookings")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", id)
    .single();

  if (!bookingData) {
    notFound();
  }
  const booking = bookingData as Booking;

  const [
    { data: partiesData },
    { data: tripBookingsData },
    { data: deliveryData },
    { data: allocationsData },
  ] = await Promise.all([
    supabase
      .from("parties")
      .select("*")
      .eq("organization_id", orgId)
      .in("id", [booking.sender_party_id, booking.receiver_party_id, booking.payer_party_id]),
    supabase
      .from("trip_bookings")
      .select("*")
      .eq("organization_id", orgId)
      .eq("booking_id", booking.id)
      .eq("is_active", true),
    supabase
      .from("delivery_confirmations")
      .select("*")
      .eq("organization_id", orgId)
      .eq("booking_id", booking.id)
      .maybeSingle(),
    supabase
      .from("payment_allocations")
      .select("*")
      .eq("organization_id", orgId)
      .eq("booking_id", booking.id)
      .order("allocated_at", { ascending: true }),
  ]);

  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const activeTripBooking = tripBookings[0] ?? null;

  let activeTrip: Trip | null = null;
  if (activeTripBooking) {
    const { data: tripData } = await supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .eq("id", activeTripBooking.trip_id)
      .maybeSingle();
    activeTrip = (tripData as Trip | null) ?? null;
  }

  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const paymentIds = [...new Set(allocations.map((a) => a.payment_id))];
  let paymentsById = new Map<string, Payment>();
  if (paymentIds.length > 0) {
    const { data: paymentsData } = await supabase
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .in("id", paymentIds);
    paymentsById = new Map(((paymentsData ?? []) as Payment[]).map((p) => [p.id, p]));
  }

  const commissionIds = getCommissionOnlyBookingIds(activeTrip ? [activeTrip] : [], tripBookings);
  const balance = computeBiltyBalance(booking, allocations, commissionIds);
  const delivery = (deliveryData as DeliveryConfirmation | null) ?? null;

  const sender = partyById.get(booking.sender_party_id);
  const receiver = partyById.get(booking.receiver_party_id);
  const payer = partyById.get(booking.payer_party_id);

  const whatsappMessage = buildBiltyWhatsAppMessage({
    organizationName: ctx.organization.name,
    organizationPhone: ctx.organization.phone,
    biltyNumber: booking.bilty_number,
    bookingDate: booking.booking_date,
    senderName: sender?.name ?? "—",
    receiverName: receiver?.name ?? "—",
    origin: booking.origin,
    destination: booking.destination,
    packageCount: booking.package_count,
    goodsDescription: booking.goods_description,
    truckNumber: activeTrip?.truck_number ?? null,
    driverName: activeTrip?.driver_name ?? null,
    agreedFreightPaisa: balance.agreedFreightPaisa,
    balanceDuePaisa: balance.balanceDuePaisa,
    deliveryStatus: booking.delivery_status,
    isCommissionOnly: balance.isCommissionOnly,
  });

  const canCancel =
    booking.delivery_status !== "delivered" &&
    booking.delivery_status !== "cancelled" &&
    balance.allocatedPaisa === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/bilties"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {ctx.labels.bilties}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
              {booking.bilty_number}
            </h1>
            <DeliveryStatusBadge status={booking.delivery_status} locale={ctx.locale} />
            <PaymentStatusBadge status={balance.paymentStatus} locale={ctx.locale} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Booked {formatDateKarachi(booking.booking_date)}</span>
            <span className="route-pill">
              {booking.origin} → {booking.destination}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <WhatsAppShareButton
            message={whatsappMessage}
            phone={booking.sender_phone || sender?.phone || booking.receiver_phone || receiver?.phone}
            label="WhatsApp"
          />
          <Button asChild variant="outline">
            <Link href={`/bilties/${booking.id}/print`}>
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Link>
          </Button>
          {!balance.isCommissionOnly &&
            booking.delivery_status !== "cancelled" &&
            balance.balanceDuePaisa > 0 && (
              <Button asChild>
                <Link href={`/payments/new?booking_id=${booking.id}&party_id=${booking.payer_party_id}`}>
                  <Banknote className="h-4 w-4" />
                  Record Payment
                </Link>
              </Button>
            )}
          {!activeTrip && booking.delivery_status === "booked" && (
            <Button asChild variant="secondary">
              <Link href={`/trips/new?booking_id=${booking.id}`}>
                <Truck className="h-4 w-4" />
                Dispatch on Gaari
              </Link>
            </Button>
          )}
          {canCancel && (
            <CancelBiltyDialog bookingId={booking.id} biltyNumber={booking.bilty_number} />
          )}
        </div>
      </div>

      {/* Shipment Lifecycle Timeline (Rose Rocket / Samsara pattern) */}
      <ShipmentLifecycleStepper
        deliveryStatus={booking.delivery_status}
        bookingDate={booking.booking_date}
        origin={booking.origin}
        destination={booking.destination}
        tripNumber={activeTrip?.trip_number}
        tripId={activeTrip?.id}
        truckNumber={activeTrip?.truck_number}
        deliveredAt={delivery?.delivered_at}
        locale={ctx.locale}
      />

      {/* Key Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <CardHeader className="pb-2 pt-5">
            <CardDescription>{ctx.labels.freightLabel}</CardDescription>
            <CardTitle className="tabular-nums text-2xl">
              {formatPkr(booking.agreed_freight_paisa)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {balance.isCommissionOnly ? (
              <span>Commission-only trip: customer pays truck owner directly.</span>
            ) : (
              <span className="tabular-nums">
                Paid: {formatPkr(balance.allocatedPaisa)} · Balance Due:{" "}
                <strong className="text-amber-700">{formatPkr(balance.balanceDuePaisa)}</strong>
              </span>
            )}
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
          <CardHeader className="pb-2 pt-5">
            <CardDescription>{ctx.labels.gaariNumber} &amp; Trip</CardDescription>
            <CardTitle className="text-xl">
              {activeTrip ? (
                <Link href={`/trips/${activeTrip.id}`} className="truck-plate text-sm hover:border-emerald-400">
                  {activeTrip.truck_number}
                </Link>
              ) : (
                "Not Dispatched Yet"
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            {activeTrip ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-slate-700">{activeTrip.trip_number}</span>
                  <ArrangementBadge arrangement={activeTrip.arrangement} locale={ctx.locale} />
                </div>
                <p>
                  Driver: {activeTrip.driver_name}
                  {activeTrip.driver_phone ? ` (${activeTrip.driver_phone})` : ""}
                </p>
              </>
            ) : (
              <p>Waiting at adda to be loaded onto a gaari.</p>
            )}
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-600" />
          <CardHeader className="pb-2 pt-5">
            <CardDescription>{ctx.labels.payerLabel}</CardDescription>
            <CardTitle className="text-lg">
              <Link href={`/khata/${booking.payer_party_id}`} className="text-primary hover:underline">
                {payer?.name ?? "—"}
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Role: <span className="capitalize">{booking.payer_role}</span> · Open Party Khata for full running balance
          </CardContent>
        </Card>
      </div>

      {/* Parties & Maal Details */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Shipment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">{ctx.labels.senderLabel}</p>
                <p className="font-semibold">{sender?.name ?? "—"}</p>
                {booking.sender_phone && (
                  <p className="text-xs text-muted-foreground">{booking.sender_phone}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{ctx.labels.receiverLabel}</p>
                <p className="font-semibold">{receiver?.name ?? "—"}</p>
                {booking.receiver_phone && (
                  <p className="text-xs text-muted-foreground">{booking.receiver_phone}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Origin → Destination</p>
                <p className="font-semibold">
                  {booking.origin} → {booking.destination}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{ctx.labels.packagesLabel}</p>
                <p className="font-semibold">
                  {booking.package_count} pkg
                  {booking.weight_kg ? ` · ${booking.weight_kg} kg` : ""}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{ctx.labels.goodsLabel}</p>
              <p className="font-medium">{booking.goods_description}</p>
            </div>
            {booking.notes && (
              <div>
                <p className="text-xs text-muted-foreground">Notes</p>
                <p>{booking.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Delivery Confirmation */}
        <Card>
          <CardHeader>
            <CardTitle>Delivery Status</CardTitle>
            <CardDescription>
              Delivery and payment statuses are tracked independently.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {delivery ? (
              <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Received By</p>
                  <p className="font-semibold text-emerald-950">{delivery.receiver_name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Delivered At (Karachi)</p>
                  <p className="font-medium">{formatDateTimeKarachi(delivery.delivered_at)}</p>
                </div>
                {delivery.notes && (
                  <div>
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p>{delivery.notes}</p>
                  </div>
                )}
                {delivery.receipt_photo_path && (
                  <DeliveryPhotoViewer path={delivery.receipt_photo_path} />
                )}
              </div>
            ) : booking.delivery_status !== "cancelled" ? (
              <ConfirmDeliveryPanel
                bookingId={booking.id}
                biltyNumber={booking.bilty_number}
                defaultReceiverName={receiver?.name ?? ""}
              />
            ) : (
              <p className="text-sm text-muted-foreground">This bilty is cancelled.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Payment Allocations */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Allocations on this {ctx.labels.bilty}</CardTitle>
          <CardDescription>
            Original receipts remain visible even when allocated across multiple bilties or reversed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allocations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments allocated to this bilty yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Receipt #</th>
                    <th className="py-2 pr-3">Payment Date</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Allocated Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {allocations.map((a) => {
                    const p = paymentsById.get(a.payment_id);
                    return (
                      <tr key={a.id} className={a.is_reversed ? "opacity-60 line-through" : ""}>
                        <td className="py-2.5 pr-3 font-medium">{p?.receipt_number ?? "—"}</td>
                        <td className="py-2.5 pr-3">
                          {p ? formatDateKarachi(p.payment_date) : "—"}
                        </td>
                        <td className="py-2.5 pr-3">
                          {p ? formatMethodLabel(p.method) : "—"}
                          {p?.reference_no ? ` (${p.reference_no})` : ""}
                        </td>
                        <td className="py-2.5 pr-3">
                          {a.is_reversed ? "Reversed" : "Active"}
                        </td>
                        <td className="tabular-nums py-2.5 text-right font-semibold">
                          {formatPkr(a.amount_paisa)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
