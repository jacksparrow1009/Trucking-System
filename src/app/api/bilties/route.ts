import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { createBiltySchema } from "@/lib/validation";
import { buildBiltyRegisterRows, sanitizePostgrestSearch } from "@/lib/search/query";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const rawQ = searchParams.get("q") ?? "";
  const safeQ = sanitizePostgrestSearch(rawQ);
  const date = (searchParams.get("date") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();
  const pay = (searchParams.get("pay") ?? "").trim();
  const limitParam = Number(searchParams.get("limit") ?? "150");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 10), 300) : 150;

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  let matchedPartyIds: string[] = [];
  let matchedBookingIdsFromTrips: string[] = [];

  if (safeQ) {
    const [{ data: matchingParties }, { data: matchingTrips }] = await Promise.all([
      supabase
        .from("parties")
        .select("id")
        .eq("organization_id", orgId)
        .or(`name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`)
        .limit(100),
      supabase
        .from("trips")
        .select("id")
        .eq("organization_id", orgId)
        .or(`truck_number.ilike.%${safeQ}%,trip_number.ilike.%${safeQ}%`)
        .limit(100),
    ]);

    matchedPartyIds = (matchingParties ?? []).map((p: { id: string }) => p.id);
    const matchedTripIds = (matchingTrips ?? []).map((t: { id: string }) => t.id);

    if (matchedTripIds.length > 0) {
      const { data: matchingTbs } = await supabase
        .from("trip_bookings")
        .select("booking_id")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .in("trip_id", matchedTripIds)
        .limit(250);
      matchedBookingIdsFromTrips = (matchingTbs ?? []).map(
        (tb: { booking_id: string }) => tb.booking_id
      );
    }
  }

  let bookingsQuery = supabase
    .from("bookings")
    .select("*")
    .eq("organization_id", orgId)
    .order("booking_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    bookingsQuery = bookingsQuery.eq("booking_date", date);
  }
  if (status && ["booked", "in_transit", "delivered", "cancelled"].includes(status)) {
    bookingsQuery = bookingsQuery.eq("delivery_status", status);
  }
  if (safeQ) {
    const orFilters = [
      `bilty_number.ilike.%${safeQ}%`,
      `origin.ilike.%${safeQ}%`,
      `destination.ilike.%${safeQ}%`,
      `goods_description.ilike.%${safeQ}%`,
    ];
    if (matchedPartyIds.length > 0) {
      const idList = matchedPartyIds.join(",");
      orFilters.push(`sender_party_id.in.(${idList})`);
      orFilters.push(`receiver_party_id.in.(${idList})`);
      orFilters.push(`payer_party_id.in.(${idList})`);
    }
    if (matchedBookingIdsFromTrips.length > 0) {
      orFilters.push(`id.in.(${matchedBookingIdsFromTrips.join(",")})`);
    }
    bookingsQuery = bookingsQuery.or(orFilters.join(","));
  }

  const { data: bookingsData, error: bookingsError } = await bookingsQuery;
  if (bookingsError) {
    return NextResponse.json({ error: bookingsError.message }, { status: 500 });
  }

  const bookings = (bookingsData ?? []) as Booking[];
  if (bookings.length === 0) {
    return NextResponse.json({ rows: [], totalFreightPaisa: 0, totalDuePaisa: 0 });
  }

  const bookingIds = bookings.map((b) => b.id);
  const partyIdSet = new Set<string>();
  for (const b of bookings) {
    partyIdSet.add(b.sender_party_id);
    partyIdSet.add(b.receiver_party_id);
    partyIdSet.add(b.payer_party_id);
  }

  const [{ data: partiesData }, { data: tripBookingsData }, { data: allocationsData }] =
    await Promise.all([
      supabase
        .from("parties")
        .select("*")
        .eq("organization_id", orgId)
        .in("id", Array.from(partyIdSet)),
      supabase
        .from("trip_bookings")
        .select("*")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .in("booking_id", bookingIds),
      supabase
        .from("payment_allocations")
        .select("*")
        .eq("organization_id", orgId)
        .in("booking_id", bookingIds),
    ]);

  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const tripIds = Array.from(new Set(tripBookings.map((tb) => tb.trip_id)));
  const { data: tripsData } =
    tripIds.length > 0
      ? await supabase
          .from("trips")
          .select("*")
          .eq("organization_id", orgId)
          .in("id", tripIds)
      : { data: [] };

  let rows = buildBiltyRegisterRows({
    bookings,
    parties: (partiesData ?? []) as Party[],
    trips: (tripsData ?? []) as Trip[],
    tripBookings,
    allocations: (allocationsData ?? []) as PaymentAllocation[],
    organizationName: auth.ctx.organization.name,
    organizationPhone: auth.ctx.organization.phone,
  });

  if (pay === "due") {
    rows = rows.filter(
      (r) =>
        r.delivery_status !== "cancelled" &&
        !r.is_commission_only &&
        r.balance_due_paisa > 0
    );
  }

  const totalFreightPaisa = rows.reduce((sum, r) => sum + r.agreed_freight_paisa, 0);
  const totalDuePaisa = rows.reduce(
    (sum, r) =>
      sum +
      (r.delivery_status !== "cancelled" && !r.is_commission_only
        ? Math.max(0, r.balance_due_paisa)
        : 0),
    0
  );

  return NextResponse.json({ rows, totalFreightPaisa, totalDuePaisa });
}

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createBiltySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the bilty details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("create_bilty_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_booking_date: v.booking_date,
    p_sender_party_id: v.sender_party_id,
    p_receiver_party_id: v.receiver_party_id,
    p_payer_party_id: v.payer_party_id,
    p_payer_role: v.payer_role,
    p_origin: v.origin,
    p_destination: v.destination,
    p_goods_description: v.goods_description,
    p_package_count: v.package_count,
    p_weight_kg: v.weight_kg,
    p_sender_phone: v.sender_phone || null,
    p_receiver_phone: v.receiver_phone || null,
    p_agreed_freight_paisa: v.agreed_freight_paisa,
    p_notes: v.notes || null,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not save bilty. Your form values are preserved — please retry." },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
