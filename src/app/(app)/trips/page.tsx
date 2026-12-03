import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrangementBadge, TripStatusBadge } from "@/components/status-badges";
import type { Booking, Party, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TripsListPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [{ data: tripsData }, { data: tbData }, { data: bookingsData }, { data: partiesData }] =
    await Promise.all([
      supabase
        .from("trips")
        .select("*")
        .eq("organization_id", orgId)
        .order("trip_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
      supabase.from("bookings").select("*").eq("organization_id", orgId),
      supabase.from("parties").select("*").eq("organization_id", orgId),
    ]);

  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tbData ?? []) as TripBooking[];
  const bookingById = new Map(((bookingsData ?? []) as Booking[]).map((b) => [b.id, b]));
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dispatch &amp; Delivery Trips</h1>
          <p className="text-sm text-muted-foreground">
            Track which gaari carries each bilty, confirm individual deliveries, and settle owned,
            hired, or commission trips.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/trips/new">
            <PlusCircle className="h-5 w-5" />
            Dispatch Gaari
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {trips.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No trips dispatched yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Trip # / Date</th>
                    <th className="px-4 py-3">{ctx.labels.gaariNumber} &amp; Driver</th>
                    <th className="px-4 py-3">Arrangement</th>
                    <th className="px-4 py-3">Route &amp; Bilties</th>
                    <th className="px-4 py-3 text-right">Hire / Comm.</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {trips.map((t) => {
                    const tbs = tripBookings.filter((x) => x.trip_id === t.id);
                    const deliveredCount = tbs.filter(
                      (x) => bookingById.get(x.booking_id)?.delivery_status === "delivered"
                    ).length;
                    const inTransitCount = tbs.length - deliveredCount;
                    const owner = t.truck_owner_party_id
                      ? partyById.get(t.truck_owner_party_id)
                      : null;

                    return (
                      <tr key={t.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 align-top">
                          <Link
                            href={`/trips/${t.id}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {t.trip_number}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {formatDateKarachi(t.trip_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono font-bold">{t.truck_number}</div>
                          <div className="text-xs text-muted-foreground">
                            {t.driver_name}
                            {owner ? ` · Malik: ${owner.name}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <ArrangementBadge arrangement={t.arrangement} />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {t.route_origin} → {t.route_destination}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {tbs.length} {tbs.length === 1 ? "bilty" : "bilties"} ·{" "}
                            <span className="text-emerald-700">{deliveredCount} delivered</span> ·{" "}
                            <span className={inTransitCount > 0 ? "font-semibold text-sky-700" : ""}>
                              {inTransitCount} in transit
                            </span>
                          </div>
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right align-top font-semibold">
                          {t.arrangement === "hired"
                            ? formatPkr(t.agreed_hire_paisa)
                            : t.arrangement === "commission"
                              ? formatPkr(t.commission_paisa)
                              : "Owned"}
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <div className="flex flex-col items-end gap-1.5">
                            <TripStatusBadge status={t.status} />
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/trips/${t.id}`}>Open Trip</Link>
                            </Button>
                          </div>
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
