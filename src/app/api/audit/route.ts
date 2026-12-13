import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { buildOrganizationAuditTimeline, type AuditCategory } from "@/lib/audit";
import { sanitizePostgrestSearch } from "@/lib/search/query";
import type {
  Booking,
  CashbookClosing,
  DeliveryConfirmation,
  OrganizationMembership,
  Party,
  Payment,
  Trip,
} from "@/lib/types";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isOwner) {
    return NextResponse.json({ error: "Owner permission required" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const rawQ = (searchParams.get("q") ?? "").trim();
  const safeQ = sanitizePostgrestSearch(rawQ);
  const cat = (searchParams.get("cat") ?? "all").toLowerCase();

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  let bookingsQuery = supabase
    .from("bookings")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(150);

  let tripsQuery = supabase
    .from("trips")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(100);

  let paymentsQuery = supabase
    .from("payments")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (safeQ) {
    const { data: matchedParties } = await supabase
      .from("parties")
      .select("id")
      .eq("organization_id", orgId)
      .ilike("name", `%${safeQ}%`)
      .limit(80);
    const partyIds = (matchedParties ?? []).map((p: { id: string }) => p.id);

    const bOr = [
      `bilty_number.ilike.%${safeQ}%`,
      `origin.ilike.%${safeQ}%`,
      `destination.ilike.%${safeQ}%`,
      `cancellation_reason.ilike.%${safeQ}%`,
    ];
    if (partyIds.length > 0) {
      bOr.push(`sender_party_id.in.(${partyIds.join(",")})`);
      bOr.push(`receiver_party_id.in.(${partyIds.join(",")})`);
    }
    bookingsQuery = bookingsQuery.or(bOr.join(","));

    tripsQuery = tripsQuery.or(
      `trip_number.ilike.%${safeQ}%,truck_number.ilike.%${safeQ}%,driver_name.ilike.%${safeQ}%,route_origin.ilike.%${safeQ}%,route_destination.ilike.%${safeQ}%`
    );

    const pOr = [
      `receipt_number.ilike.%${safeQ}%`,
      `notes.ilike.%${safeQ}%`,
      `reversal_reason.ilike.%${safeQ}%`,
      `reference_no.ilike.%${safeQ}%`,
    ];
    if (partyIds.length > 0) {
      pOr.push(`party_id.in.(${partyIds.join(",")})`);
    }
    paymentsQuery = paymentsQuery.or(pOr.join(","));
  }

  const [
    { data: staffData },
    { data: partiesData },
    { data: bookingsData },
    { data: tripsData },
    { data: deliveriesData },
    { data: paymentsData },
    { data: closingsData },
  ] = await Promise.all([
    supabase.from("organization_memberships").select("*").eq("organization_id", orgId),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    bookingsQuery,
    tripsQuery,
    supabase
      .from("delivery_confirmations")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(150),
    paymentsQuery,
    supabase
      .from("cashbook_closings")
      .select("*")
      .eq("organization_id", orgId)
      .order("closed_at", { ascending: false })
      .limit(60),
  ]);

  let events = buildOrganizationAuditTimeline({
    staff: (staffData ?? []) as OrganizationMembership[],
    parties: (partiesData ?? []) as Party[],
    bookings: (bookingsData ?? []) as Booking[],
    trips: (tripsData ?? []) as Trip[],
    deliveries: (deliveriesData ?? []) as DeliveryConfirmation[],
    payments: (paymentsData ?? []) as Payment[],
    closings: (closingsData ?? []) as CashbookClosing[],
  });

  if (cat !== "all") {
    events =
      cat === "ops"
        ? events.filter((e) => e.category === "trip" || e.category === "delivery")
        : events.filter((e) => e.category === (cat as AuditCategory));
  }

  if (rawQ) {
    const lower = rawQ.toLowerCase();
    events = events.filter(
      (e) =>
        e.title.toLowerCase().includes(lower) ||
        e.reference.toLowerCase().includes(lower) ||
        e.details.toLowerCase().includes(lower) ||
        e.actorName.toLowerCase().includes(lower) ||
        (e.amountLabel?.toLowerCase().includes(lower) ?? false)
    );
  }

  return NextResponse.json({ events });
}
