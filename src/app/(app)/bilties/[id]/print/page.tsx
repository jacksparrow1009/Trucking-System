import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { PrintableBiltyView } from "@/components/printable-bilty-view";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrintableBiltyPage({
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

  const [{ data: partiesData }, { data: tbData }, { data: allocData }] = await Promise.all([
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
      .from("payment_allocations")
      .select("*")
      .eq("organization_id", orgId)
      .eq("booking_id", booking.id),
  ]);

  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));
  const tripBookings = (tbData ?? []) as TripBooking[];
  let activeTrip: Trip | null = null;
  if (tripBookings[0]) {
    const { data: t } = await supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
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
    <PrintableBiltyView
      data={{
        organizationName: ctx.organization.name,
        addaLocation: ctx.organization.adda_location,
        organizationAddress: ctx.organization.address,
        organizationPhone: ctx.organization.phone,
        bookingId: booking.id,
        biltyNumber: booking.bilty_number,
        bookingDate: booking.booking_date,
        origin: booking.origin,
        destination: booking.destination,
        senderName: sender?.name ?? "—",
        senderPhone: booking.sender_phone || sender?.phone || null,
        receiverName: receiver?.name ?? "—",
        receiverPhone: booking.receiver_phone || receiver?.phone || null,
        payerName: payer?.name ?? "—",
        payerRole: booking.payer_role,
        packageCount: booking.package_count,
        goodsDescription: booking.goods_description,
        weightKg: booking.weight_kg,
        notes: booking.notes,
        deliveryStatus: booking.delivery_status,
        truckNumber: activeTrip?.truck_number ?? null,
        driverName: activeTrip?.driver_name ?? null,
        agreedFreightPaisa: balance.agreedFreightPaisa,
        allocatedPaisa: balance.allocatedPaisa,
        balanceDuePaisa: balance.balanceDuePaisa,
        isCommissionOnly: balance.isCommissionOnly,
        labels: ctx.labels,
      }}
    />
  );
}
