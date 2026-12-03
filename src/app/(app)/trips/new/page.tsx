import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { NewTripForm } from "@/components/new-trip-form";
import type { Booking, Party, TripBooking, Truck } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewTripPage({
  searchParams,
}: {
  searchParams: Promise<{ booking_id?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [{ data: partiesData }, { data: trucksData }, { data: bookingsData }, { data: activeTbData }] =
    await Promise.all([
      supabase
        .from("parties")
        .select("*")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("trucks")
        .select("*")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("registration_no"),
      supabase
        .from("bookings")
        .select("*")
        .eq("organization_id", orgId)
        .eq("delivery_status", "booked")
        .order("booking_date", { ascending: true }),
      supabase.from("trip_bookings").select("booking_id").eq("organization_id", orgId).eq("is_active", true),
    ]);

  const parties = (partiesData ?? []) as Party[];
  const trucks = (trucksData ?? []) as Truck[];
  const partyById = new Map(parties.map((p) => [p.id, p]));
  const assignedBookingIds = new Set(
    ((activeTbData ?? []) as Pick<TripBooking, "booking_id">[]).map((x) => x.booking_id)
  );

  const unassignedBookings = ((bookingsData ?? []) as Booking[])
    .filter((b) => !assignedBookingIds.has(b.id))
    .map((b) => ({
      ...b,
      payer_name: partyById.get(b.payer_party_id)?.name ?? "—",
    }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dispatch a Gaari</h1>
        <p className="text-sm text-muted-foreground">
          Pick a saved gaari to auto-fill driver &amp; Malik, or enter any gaari number manually.
        </p>
      </div>
      <NewTripForm
        initialParties={parties}
        savedTrucks={trucks}
        unassignedBookings={unassignedBookings}
        defaultBookingId={params.booking_id}
        labels={ctx.labels}
      />
    </div>
  );
}
