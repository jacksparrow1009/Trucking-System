import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { PrintableTripChallan, type ChallanStopItem } from "@/components/printable-trip-challan";
import type { Booking, Party, Payment, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrintableTripChallanPage({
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

  const [{ data: tbData }, { data: partiesData }, { data: paymentsData }] = await Promise.all([
    supabase
      .from("trip_bookings")
      .select("*")
      .eq("organization_id", orgId)
      .eq("trip_id", trip.id)
      .eq("is_active", true)
      .order("stop_order", { ascending: true }),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase.from("payments").select("*").eq("organization_id", orgId).eq("trip_id", trip.id),
  ]);

  const tripBookings = (tbData ?? []) as TripBooking[];
  const bookingIds = tripBookings.map((x) => x.booking_id);
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));

  let bookings: Booking[] = [];
  if (bookingIds.length > 0) {
    const { data: bData } = await supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .in("id", bookingIds);
    bookings = (bData ?? []) as Booking[];
  }
  const bookingById = new Map(bookings.map((b) => [b.id, b]));

  const stops: ChallanStopItem[] = [];
  for (const tb of tripBookings) {
    const b = bookingById.get(tb.booking_id);
    if (!b) continue;
    const sender = partyById.get(b.sender_party_id);
    const receiver = partyById.get(b.receiver_party_id);
    stops.push({
      stopOrder: tb.stop_order,
      stopCity: tb.stop_city,
      biltyNumber: b.bilty_number,
      senderName: sender?.name ?? "—",
      receiverName: receiver?.name ?? "—",
      receiverPhone: b.receiver_phone || receiver?.phone || null,
      packageCount: b.package_count,
      weightKg: b.weight_kg,
      goodsDescription: b.goods_description,
      agreedFreightPaisa: b.agreed_freight_paisa,
      deliveryStatus: b.delivery_status,
    });
  }

  const hirePaidPaisa = ((paymentsData ?? []) as Payment[])
    .filter((p) => p.purpose === "truck_hire_payment")
    .reduce((sum, p) => sum + (p.is_reversal ? -p.amount_paisa : p.amount_paisa), 0);

  return (
    <PrintableTripChallan
      data={{
        organizationName: ctx.organization.name,
        addaLocation: ctx.organization.adda_location,
        organizationAddress: ctx.organization.address,
        organizationPhone: ctx.organization.phone,
        tripId: trip.id,
        tripNumber: trip.trip_number,
        tripDate: trip.trip_date,
        arrangement: trip.arrangement,
        truckNumber: trip.truck_number,
        driverName: trip.driver_name,
        driverPhone: trip.driver_phone,
        truckOwnerName: trip.truck_owner_party_id
          ? partyById.get(trip.truck_owner_party_id)?.name ?? null
          : null,
        routeOrigin: trip.route_origin,
        routeDestination: trip.route_destination,
        agreedHirePaisa: trip.agreed_hire_paisa,
        hirePaidPaisa,
        hireDuePaisa: Math.max(0, trip.agreed_hire_paisa - hirePaidPaisa),
        commissionPaisa: trip.commission_paisa,
        notes: trip.notes,
        stops,
        labels: ctx.labels,
      }}
    />
  );
}
