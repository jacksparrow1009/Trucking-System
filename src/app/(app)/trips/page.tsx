import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { buildTripRegisterRows } from "@/lib/search/query";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TripsRegisterClient } from "@/components/trips-register-client";
import type { Booking, Party, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TripsListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const initialQuery = (params.q ?? "").trim();
  const initialStatus = (params.status ?? "").trim();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [{ data: tripsData }, { data: tbData }, { data: bookingsData }, { data: partiesData }] =
    await Promise.all([
      supabase
        .from("trips")
        .select("*")
        .eq("organization_id", orgId)
        .order("trip_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
      supabase.from("bookings").select("*").eq("organization_id", orgId),
      supabase.from("parties").select("*").eq("organization_id", orgId),
    ]);

  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tbData ?? []) as TripBooking[];
  const bookings = (bookingsData ?? []) as Booking[];
  const parties = (partiesData ?? []) as Party[];
  const bookingById = new Map(bookings.map((b) => [b.id, b]));

  const dispatchedCount = trips.filter((x) => x.status === "dispatched").length;
  const completedCount = trips.filter((x) => x.status === "completed").length;
  const pendingStopsCount = tripBookings.filter(
    (tb) => bookingById.get(tb.booking_id)?.delivery_status === "in_transit"
  ).length;

  const initialRows = buildTripRegisterRows({
    trips,
    tripBookings,
    bookings,
    parties,
  });

  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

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

      <TripsRegisterClient
        initialRows={initialRows}
        initialCounts={{
          all: trips.length,
          dispatched: dispatchedCount,
          completed: completedCount,
        }}
        initialQuery={initialQuery}
        initialStatus={initialStatus}
      />
    </div>
  );
}
