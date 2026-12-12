import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { ArrangementBadge, TripStatusBadge } from "@/components/status-badges";
import type { Booking, Party, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TripsListPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const filterStatus = (params.status ?? "").trim();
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

  const dispatchedCount = trips.filter((x) => x.status === "dispatched").length;
  const completedCount = trips.filter((x) => x.status === "completed").length;
  const pendingStopsCount = tripBookings.filter(
    (tb) => bookingById.get(tb.booking_id)?.delivery_status === "in_transit"
  ).length;

  const filteredTrips = filterStatus
    ? trips.filter((tr) => tr.status === filterStatus)
    : trips;

  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

  const tabs = [
    { id: "all", href: "/trips", label: isUrdu ? "تمام ٹرپس" : "All Trips", count: trips.length, active: !filterStatus },
    { id: "dispatched", href: "/trips?status=dispatched", label: t.status.dispatched, count: dispatchedCount, active: filterStatus === "dispatched" },
    { id: "completed", href: "/trips?status=completed", label: t.status.allDelivered, count: completedCount, active: filterStatus === "completed" },
  ];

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

      {/* Live Fleet Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isUrdu ? "راستے میں گاڑیاں" : "Active Trucks on Road"}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-sky-700">
              {dispatchedCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isUrdu ? "ڈلیوری کے منتظر اسٹاپس" : "Pending Delivery Stops"}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-amber-700">
              {pendingStopsCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-600" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isUrdu ? "مکمل شدہ ٹرپس" : "Completed Trips"}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
              {completedCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Preset Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab.active
                ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`tabular-nums rounded-full px-1.5 py-0.5 text-[11px] ${
                tab.active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {tab.count}
            </span>
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {filteredTrips.length === 0 ? (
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
                  {filteredTrips.map((trip) => {
                    const tbs = tripBookings.filter((x) => x.trip_id === trip.id);
                    const deliveredCount = tbs.filter(
                      (x) => bookingById.get(x.booking_id)?.delivery_status === "delivered"
                    ).length;
                    const inTransitCount = tbs.length - deliveredCount;
                    const progressPct = tbs.length > 0 ? Math.round((deliveredCount / tbs.length) * 100) : 0;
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
                          <div className="mt-2 max-w-[200px]">
                            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                              <span>
                                <strong className="text-emerald-700">{deliveredCount}</strong>/
                                {tbs.length} {t.status.delivered}
                              </span>
                              {inTransitCount > 0 && (
                                <span className="font-semibold text-sky-700">
                                  {inTransitCount} {t.status.inTransit}
                                </span>
                              )}
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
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
