import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { dispatchTripSchema } from "@/lib/validation";
import { buildTripRegisterRows, sanitizePostgrestSearch } from "@/lib/search/query";
import type { Booking, Party, Trip, TripBooking } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  const status = (searchParams.get("status") ?? "").trim();
  const limitParam = Number(searchParams.get("limit") ?? "150");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 10), 300) : 150;

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  let matchedOwnerIds: string[] = [];
  if (safeQ) {
    const { data: matchingOwners } = await supabase
      .from("parties")
      .select("id")
      .eq("organization_id", orgId)
      .or(`name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`)
      .limit(100);
    matchedOwnerIds = (matchingOwners ?? []).map((p: { id: string }) => p.id);
  }

  let tripsQuery = supabase
    .from("trips")
    .select("*")
    .eq("organization_id", orgId)
    .order("trip_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (status && ["dispatched", "completed", "cancelled"].includes(status)) {
    tripsQuery = tripsQuery.eq("status", status);
  }
  if (safeQ) {
    const orFilters = [
      `trip_number.ilike.%${safeQ}%`,
      `truck_number.ilike.%${safeQ}%`,
      `driver_name.ilike.%${safeQ}%`,
      `route_origin.ilike.%${safeQ}%`,
      `route_destination.ilike.%${safeQ}%`,
    ];
    if (matchedOwnerIds.length > 0) {
      orFilters.push(`truck_owner_party_id.in.(${matchedOwnerIds.join(",")})`);
    }
    tripsQuery = tripsQuery.or(orFilters.join(","));
  }

  const { data: tripsData, error: tripsError } = await tripsQuery;
  if (tripsError) {
    return NextResponse.json({ error: tripsError.message }, { status: 500 });
  }

  const trips = (tripsData ?? []) as Trip[];
  if (trips.length === 0) {
    return NextResponse.json({ rows: [] });
  }

  const tripIds = trips.map((t) => t.id);
  const ownerIds = Array.from(
    new Set(trips.map((t) => t.truck_owner_party_id).filter((id): id is string => Boolean(id)))
  );

  const [{ data: tbData }, { data: partiesData }] = await Promise.all([
    supabase
      .from("trip_bookings")
      .select("*")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .in("trip_id", tripIds),
    ownerIds.length > 0
      ? supabase.from("parties").select("*").eq("organization_id", orgId).in("id", ownerIds)
      : Promise.resolve({ data: [] }),
  ]);

  const tripBookings = (tbData ?? []) as TripBooking[];
  const bookingIds = Array.from(new Set(tripBookings.map((tb) => tb.booking_id)));
  const { data: bookingsData } =
    bookingIds.length > 0
      ? await supabase
          .from("bookings")
          .select("*")
          .eq("organization_id", orgId)
          .in("id", bookingIds)
      : { data: [] };

  const rows = buildTripRegisterRows({
    trips,
    tripBookings,
    bookings: (bookingsData ?? []) as Booking[],
    parties: (partiesData ?? []) as Party[],
  });

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = dispatchTripSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the dispatch details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("dispatch_trip_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_trip_date: v.trip_date,
    p_arrangement: v.arrangement,
    p_truck_id: v.truck_id,
    p_truck_number: v.truck_number,
    p_driver_name: v.driver_name,
    p_driver_phone: v.driver_phone || null,
    p_driver_party_id: v.driver_party_id,
    p_truck_owner_party_id: v.truck_owner_party_id,
    p_route_origin: v.route_origin,
    p_route_destination: v.route_destination,
    p_agreed_hire_paisa: v.arrangement === "hired" ? v.agreed_hire_paisa : 0,
    p_commission_paisa: v.arrangement === "commission" ? v.commission_paisa : 0,
    p_commission_payer_party_id:
      v.arrangement === "commission" ? v.commission_payer_party_id : null,
    p_notes: v.notes || null,
    p_booking_stops: v.booking_stops,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to dispatch truck" },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
