import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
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

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {trips.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t.trips.noTrips}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.trips.tripNoDate}</th>
                    <th className="px-4 py-3 text-left">{t.trips.gaariDriver}</th>
                    <th className="px-4 py-3 text-left">{t.trips.arrangement}</th>
                    <th className="px-4 py-3 text-left">{t.trips.routeBilties}</th>
                    <th className="px-4 py-3 text-right">{t.trips.hireComm}</th>
                    <th className="px-4 py-3 text-right">{t.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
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
                      <tr key={trip.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 align-top">
                          <Tooltip content={locale === "ur" ? "ٹرپ کی تفصیل اور ڈلیوری کھولیں" : "Open trip manifest, expenses & deliveries"}>
                            <Link
                              href={`/trips/${trip.id}`}
                              dir="ltr"
                              className="inline-block font-mono font-bold text-emerald-700 hover:underline"
                            >
                              {trip.trip_number}
                            </Link>
                          </Tooltip>
                          <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                            {formatDateKarachi(trip.trip_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div dir="ltr" className="truck-plate">
                            {trip.truck_number}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {trip.driver_name}
                            {owner ? ` · ${owner.name}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <ArrangementBadge arrangement={trip.arrangement} locale={locale} />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className="route-pill">
                            {trip.route_origin} → {trip.route_destination}
                          </span>
                          <div className="mt-1 text-xs text-slate-500">
                            {tbs.length} ·{" "}
                            <span className="font-medium text-emerald-700">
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
                        <td className="tabular-nums px-4 py-3.5 text-right align-top font-bold text-slate-900">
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
