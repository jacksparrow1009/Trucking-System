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

  const { t, locale } = ctx;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.trips.title}</h1>
          <p className="text-sm text-muted-foreground">{t.trips.desc}</p>
        </div>
        <Button asChild size="lg">
          <Link href="/trips/new">
            <PlusCircle className="h-5 w-5" />
            {t.dashboard.dispatchTruck}
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {trips.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t.trips.noTrips}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-start">{t.trips.tripNoDate}</th>
                    <th className="px-4 py-3 text-start">{t.trips.gaariDriver}</th>
                    <th className="px-4 py-3 text-start">{t.trips.arrangement}</th>
                    <th className="px-4 py-3 text-start">{t.trips.routeBilties}</th>
                    <th className="px-4 py-3 text-end">{t.trips.hireComm}</th>
                    <th className="px-4 py-3 text-end">{t.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {trips.map((trip) => {
                    const tbs = tripBookings.filter((x) => x.trip_id === trip.id);
                    const deliveredCount = tbs.filter(
                      (x) => bookingById.get(x.booking_id)?.delivery_status === "delivered"
                    ).length;
                    const inTransitCount = tbs.length - deliveredCount;
                    const owner = trip.truck_owner_party_id
                      ? partyById.get(trip.truck_owner_party_id)
                      : null;

                    return (
                      <tr key={trip.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 align-top">
                          <Link
                            href={`/trips/${trip.id}`}
                            dir="ltr"
                            className="inline-block font-semibold text-primary hover:underline"
                          >
                            {trip.trip_number}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {formatDateKarachi(trip.trip_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div dir="ltr" className="inline-block font-mono font-bold">
                            {trip.truck_number}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {trip.driver_name}
                            {owner ? ` · ${owner.name}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <ArrangementBadge arrangement={trip.arrangement} locale={locale} />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {trip.route_origin} → {trip.route_destination}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {tbs.length} ·{" "}
                            <span className="text-emerald-700">
                              {deliveredCount} {t.status.delivered}
                            </span>{" "}
                            ·{" "}
                            <span
                              className={inTransitCount > 0 ? "font-semibold text-sky-700" : ""}
                            >
                              {inTransitCount} {t.status.inTransit}
                            </span>
                          </div>
                        </td>
                        <td className="tabular-nums px-4 py-3 text-end align-top font-semibold">
                          {trip.arrangement === "hired"
                            ? formatPkr(trip.agreed_hire_paisa)
                            : trip.arrangement === "commission"
                              ? formatPkr(trip.commission_paisa)
                              : t.status.ownedTruck}
                        </td>
                        <td className="px-4 py-3 text-end align-top">
                          <div className="flex flex-col items-end gap-1.5">
                            <TripStatusBadge status={trip.status} locale={locale} />
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/trips/${trip.id}`}>{t.trips.openTrip}</Link>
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
