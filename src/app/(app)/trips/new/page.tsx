import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOfficeContext } from "@/lib/office-context";
import { NewTripForm } from "@/components/new-trip-form";
import type { Booking, Party, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewTripPage({
  searchParams,
}: {
  searchParams: Promise<{ booking_id?: string }>;
}) {
  const ctx = await requireOfficeContext();
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const officeId = ctx.office.id;

  const [{ data: partiesData }, { data: bookingsData }, { data: activeTbData }] =
    await Promise.all([
      supabase
        .from("parties")
        .select("*")
        .eq("office_id", officeId)
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("bookings")
        .select("*")
        .eq("office_id", officeId)
        .eq("delivery_status", "booked")
        .order("booking_date", { ascending: true }),
      supabase.from("trip_bookings").select("booking_id").eq("office_id", officeId).eq("is_active", true),
    ]);

  const parties = (partiesData ?? []) as Party[];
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
          Attach one or more bookings with delivery stops. A booking can only belong to one active
          trip at a time.
        </p>
      </div>
      <NewTripForm
        initialParties={parties}
        unassignedBookings={unassignedBookings}
        defaultBookingId={params.booking_id}
        labels={ctx.labels}
      />
    </div>
  );
}
