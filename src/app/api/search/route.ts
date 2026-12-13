import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import {
  sanitizePostgrestSearch,
  type GlobalSearchResults,
} from "@/lib/search/query";
import type { Booking, Party, Trip, TripBooking } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  if (!safeQ) {
    const empty: GlobalSearchResults = { bilties: [], trips: [], parties: [] };
    return NextResponse.json(empty);
  }

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  const [{ data: matchedPartiesData }, { data: matchedTripsData }] = await Promise.all([
    supabase
      .from("parties")
      .select("*")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .or(`name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,city.ilike.%${safeQ}%`)
      .order("name", { ascending: true })
      .limit(25),
    supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .or(
        `trip_number.ilike.%${safeQ}%,truck_number.ilike.%${safeQ}%,driver_name.ilike.%${safeQ}%,route_origin.ilike.%${safeQ}%,route_destination.ilike.%${safeQ}%`
      )
      .order("trip_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const matchedParties = (matchedPartiesData ?? []) as Party[];
  const matchedTrips = (matchedTripsData ?? []) as Trip[];

  let bookingIdsFromTrips: string[] = [];
  if (matchedTrips.length > 0) {
    const { data: tbs } = await supabase
      .from("trip_bookings")
      .select("booking_id")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .in(
        "trip_id",
        matchedTrips.map((t) => t.id)
      )
      .limit(40);
    bookingIdsFromTrips = (tbs ?? []).map((x: { booking_id: string }) => x.booking_id);
  }

  const orFilters = [
    `bilty_number.ilike.%${safeQ}%`,
    `origin.ilike.%${safeQ}%`,
    `destination.ilike.%${safeQ}%`,
    `goods_description.ilike.%${safeQ}%`,
  ];
  if (matchedParties.length > 0) {
    const pIds = matchedParties.map((p) => p.id).join(",");
    orFilters.push(`sender_party_id.in.(${pIds})`);
    orFilters.push(`receiver_party_id.in.(${pIds})`);
    orFilters.push(`payer_party_id.in.(${pIds})`);
  }
  if (bookingIdsFromTrips.length > 0) {
    orFilters.push(`id.in.(${bookingIdsFromTrips.join(",")})`);
  }

  const { data: bookingsData } = await supabase
    .from("bookings")
    .select("*")
    .eq("organization_id", orgId)
    .or(orFilters.join(","))
    .order("booking_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(8);

  const bookings = (bookingsData ?? []) as Booking[];

  const partyIdsNeeded = new Set<string>();
  for (const b of bookings) {
    partyIdsNeeded.add(b.sender_party_id);
    partyIdsNeeded.add(b.receiver_party_id);
  }

  const [{ data: extraPartiesData }, { data: bookingTbsData }] = await Promise.all([
    partyIdsNeeded.size > 0
      ? supabase
          .from("parties")
          .select("*")
          .eq("organization_id", orgId)
          .in("id", Array.from(partyIdsNeeded))
      : Promise.resolve({ data: [] }),
    bookings.length > 0
      ? supabase
          .from("trip_bookings")
          .select("*")
          .eq("organization_id", orgId)
          .eq("is_active", true)
          .in(
            "booking_id",
            bookings.map((b) => b.id)
          )
      : Promise.resolve({ data: [] }),
  ]);

  const partyById = new Map<string, Party>();
  for (const p of [...matchedParties, ...((extraPartiesData ?? []) as Party[])]) {
    partyById.set(p.id, p);
  }

  const bookingTbs = (bookingTbsData ?? []) as TripBooking[];
  const extraTripIds = Array.from(new Set(bookingTbs.map((tb) => tb.trip_id)));
  const { data: extraTripsData } =
    extraTripIds.length > 0
      ? await supabase
          .from("trips")
          .select("*")
          .eq("organization_id", orgId)
          .in("id", extraTripIds)
      : { data: [] };

  const tripById = new Map<string, Trip>();
  for (const t of [...matchedTrips, ...((extraTripsData ?? []) as Trip[])]) {
    tripById.set(t.id, t);
  }
  const truckByBookingId = new Map<string, string | null>(
    bookingTbs.map((tb) => [tb.booking_id, tripById.get(tb.trip_id)?.truck_number ?? null])
  );

  const results: GlobalSearchResults = {
    bilties: bookings.map((b) => ({
      id: b.id,
      bilty_number: b.bilty_number,
      booking_date: b.booking_date,
      origin: b.origin,
      destination: b.destination,
      sender_name: partyById.get(b.sender_party_id)?.name ?? "—",
      receiver_name: partyById.get(b.receiver_party_id)?.name ?? "—",
      agreed_freight_paisa: b.agreed_freight_paisa,
      delivery_status: b.delivery_status,
      truck_number: truckByBookingId.get(b.id) ?? null,
    })),
    trips: matchedTrips.slice(0, 6).map((t) => ({
      id: t.id,
      trip_number: t.trip_number,
      trip_date: t.trip_date,
      truck_number: t.truck_number,
      driver_name: t.driver_name,
      route_origin: t.route_origin,
      route_destination: t.route_destination,
      status: t.status,
    })),
    parties: matchedParties.slice(0, 6).map((p) => ({
      id: p.id,
      name: p.name,
      party_type: p.party_type,
      phone: p.phone,
      city: p.city,
    })),
  };

  return NextResponse.json(results);
}
