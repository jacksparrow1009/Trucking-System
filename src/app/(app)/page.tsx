import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  BookOpen,
  ClipboardList,
  PlusCircle,
  Search,
  Truck,
  Wallet,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import {
  computeBiltyBalance,
  computeDailyCashbook,
  computePartyKhata,
  computeTruckOwnerDues,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/status-badges";
import type {
  Booking,
  CashbookClosing,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MunshiDeskPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;
  const today = todayKarachiDate();

  const [
    { data: partiesData },
    { data: bookingsData },
    { data: tripsData },
    { data: tripBookingsData },
    { data: paymentsData },
    { data: allocationsData },
    { data: closingsData },
  ] = await Promise.all([
    supabase.from("parties").select("*").eq("organization_id", orgId).order("name"),
    supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .order("booking_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .order("trip_date", { ascending: false }),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase.from("payments").select("*").eq("organization_id", orgId),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
    supabase.from("cashbook_closings").select("*").eq("organization_id", orgId),
  ]);

  const parties = (partiesData ?? []) as Party[];
  const bookings = (bookingsData ?? []) as Booking[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const payments = (paymentsData ?? []) as Payment[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const closings = (closingsData ?? []) as CashbookClosing[];

  const partyById = new Map(parties.map((p) => [p.id, p]));
  const tripById = new Map(trips.map((t) => [t.id, t]));
  const activeTripByBookingId = new Map(
    tripBookings.map((tb) => [tb.booking_id, tripById.get(tb.trip_id) ?? null])
  );

  const commissionBookingIds = getCommissionOnlyBookingIds(trips, tripBookings);

  // Q2: Customer receivables & Truck owner dues
  let totalCustomerOwedPaisa = 0;
  const customerDues: Array<{ party: Party; balanceDuePaisa: number }> = [];
  for (const party of parties) {
    if (party.party_type === "customer" || party.party_type === "both") {
      const khata = computePartyKhata({
        partyId: party.id,
        bookings,
        trips,
        tripBookings,
        payments,
        allocations,
      });
      if (khata.balanceDuePaisa > 0) {
        totalCustomerOwedPaisa += khata.balanceDuePaisa;
        customerDues.push({ party, balanceDuePaisa: khata.balanceDuePaisa });
      }
    }
  }
  customerDues.sort((a, b) => b.balanceDuePaisa - a.balanceDuePaisa);

  let totalTruckOwnerDuePaisa = 0;
  for (const party of parties) {
    if (party.party_type === "truck_owner" || party.party_type === "both") {
      const dues = computeTruckOwnerDues({
        truckOwnerPartyId: party.id,
        trips,
        payments,
      });
      if (dues.balanceDuePaisa > 0) {
        totalTruckOwnerDuePaisa += dues.balanceDuePaisa;
      }
    }
  }

  // Q3: Today's Cashbook
  const cashbook = computeDailyCashbook({
    targetDate: today,
    initialOpeningCashPaisa: ctx.organization.initial_opening_cash_paisa,
    payments,
    closings,
  });

  const inTransitCount = bookings.filter((b) => b.delivery_status === "in_transit").length;
  const bookedWaitingCount = bookings.filter((b) => b.delivery_status === "booked").length;
  const deliveredCount = bookings.filter((b) => b.delivery_status === "delivered").length;

  let unpaidCount = 0;
  for (const b of bookings) {
    if (b.delivery_status === "cancelled") continue;
    const bal = computeBiltyBalance(b, allocations, commissionBookingIds);
    if (!bal.isCommissionOnly && bal.balanceDuePaisa > 0) unpaidCount += 1;
  }

  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const activeTrips = trips.filter((tr) => tr.status === "dispatched").slice(0, 3);
  const recentBookings = bookings.slice(0, 8);
  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

  return (
    <div className="space-y-6">
      {/* Header + Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {t.dashboard.title}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
              <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {t.common.today}: <span className="tabular-nums">{formatDateKarachi(today)}</span>
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-600">{ctx.organization.name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tooltip
            content={isUrdu ? "نیا مال بک کریں اور بلٹی بنائیں" : `Book goods and issue a new ${ctx.labels.bilty}`}
            side="bottom"
          >
            <Button asChild size="lg">
              <Link href="/bilties/new">
                <PlusCircle className="h-4 w-4" />
                {isUrdu ? t.nav.newBilty : `New ${ctx.labels.bilty}`}
              </Link>
            </Button>
          </Tooltip>
          <Tooltip
            content={isUrdu ? "کیش یا بینک وصولی / ادائیگی درج کریں" : "Record customer receipt, truck hire payment, or expense"}
            side="bottom"
          >
            <Button asChild variant="outline" size="lg">
              <Link href="/payments/new">
                <Banknote className="h-4 w-4 text-emerald-700" />
                {t.dashboard.recordPayment}
              </Link>
            </Button>
          </Tooltip>
          <Tooltip
            content={isUrdu ? "بک شدہ بلٹیاں گاڑی پر لوڈ کر کے روانہ کریں" : "Assign waiting bilties to a truck and dispatch"}
            side="bottom"
          >
            <Button asChild variant="outline" size="lg">
              <Link href="/trips/new">
                <Truck className="h-4 w-4 text-slate-700" />
                {t.dashboard.dispatchTruck}
              </Link>
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Question 1: Quick Search Bar */}
      <Card className="border-slate-200/90 bg-white">
        <CardContent className="p-3">
          <form action="/bilties" method="GET" className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                name="q"
                type="search"
                placeholder={t.dashboard.searchPlaceholder}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm transition-colors placeholder:text-slate-400 focus:bg-white focus-visible:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              />
            </div>
            <Button type="submit">{t.dashboard.searchButton}</Button>
          </form>
        </CardContent>
      </Card>

      {/* The Three Everyday Questions at a Glance */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-600" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.maalGaariStatus}
                </CardDescription>
                <CardTitle className="mt-2 text-2xl font-extrabold text-slate-900">
                  <span className="tabular-nums">{inTransitCount}</span>{" "}
                  <span className="text-base font-semibold text-slate-600">
                    {t.dashboard.inTransitCount}
                  </span>
                </CardTitle>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70">
                <Truck className="h-5 w-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">
                <span className="tabular-nums font-semibold text-slate-900">
                  {bookedWaitingCount}
                </span>{" "}
                {t.dashboard.waitingAtAdda}
              </span>
              <Link
                href="/trips"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                {t.dashboard.openTripsDeliveries}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.khataReceivable}
                </CardDescription>
                <CardTitle className="tabular-nums mt-2 text-2xl font-extrabold text-amber-700">
                  {formatPkr(totalCustomerOwedPaisa)}
                </CardTitle>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200/70">
                <BookOpen className="h-5 w-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">
                {t.dashboard.truckOwnerDues}:{" "}
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatPkr(totalTruckOwnerDuePaisa)}
                </span>
              </span>
              <Link
                href="/khata"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                {t.dashboard.viewKhataOwnerDues}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.expectedCashTonight}
                </CardDescription>
                <CardTitle className="tabular-nums mt-2 text-2xl font-extrabold text-emerald-700">
                  {formatPkr(cashbook.expectedClosingPaisa)}
                </CardTitle>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">
                {t.dashboard.cashIn}:{" "}
                <span className="tabular-nums font-semibold text-emerald-700">
                  {formatPkr(cashbook.cashReceivedPaisa)}
                </span>{" "}
                · {t.dashboard.cashOut}:{" "}
                <span className="tabular-nums font-semibold text-rose-600">
                  {formatPkr(cashbook.cashPaidPaisa)}
                </span>
              </span>
              <Link
                href="/cashbook"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                {t.dashboard.openCashbookClose}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-World TMS Dispatch Board: Cargo Pipeline + Active Trucks on Road */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">
              {isUrdu ? "مال کی مراحل وار صورتحال" : "Shipment Pipeline"}
            </CardTitle>
            <CardDescription className="text-xs">
              {isUrdu ? "کسی بھی مرحلے پر کلک کر کے بلٹیاں دیکھیں" : "Click any stage to filter the Bilty register"}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 p-3.5">
            <Link
              href="/bilties?status=booked"
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 transition-colors hover:border-slate-300 hover:bg-slate-100"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {t.status.booked}
              </span>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
                {bookedWaitingCount}
              </p>
            </Link>
            <Link
              href="/bilties?status=in_transit"
              className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 transition-colors hover:border-sky-300 hover:bg-sky-50"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-sky-500" />
                {t.status.inTransit}
              </span>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-sky-800">
                {inTransitCount}
              </p>
            </Link>
            <Link
              href="/bilties?status=delivered"
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                {t.status.delivered}
              </span>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-emerald-800">
                {deliveredCount}
              </p>
            </Link>
            <Link
              href="/bilties?pay=due"
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 transition-colors hover:border-amber-300 hover:bg-amber-50"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                {isUrdu ? "بقایا کرایہ" : "Freight Due"}
              </span>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-amber-800">
                {unpaidCount}
              </p>
            </Link>
          </CardContent>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-slate-100 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <span className="status-dot-live h-2 w-2 rounded-full bg-sky-500" />
                {isUrdu ? "اس وقت سڑک پر موجود گاڑیاں" : "Active Trucks on the Road"}
              </CardTitle>
              <CardDescription className="text-xs">
                {isUrdu
                  ? "ڈلیوری کی صورتحال اور اسٹاپس کی تفصیل"
                  : "Live dispatch manifest & stop-by-stop delivery progress"}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/trips">{t.nav.dispatchDelivery}</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-3.5">
            {activeTrips.length === 0 ? (
              <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center sm:flex-row sm:text-left">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {isUrdu
                      ? "اس وقت کوئی گاڑی راستے میں نہیں ہے"
                      : "No trucks currently on the road"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {bookedWaitingCount > 0
                      ? isUrdu
                        ? `${bookedWaitingCount} بلٹیاں اڈے پر روانگی کی منتظر ہیں`
                        : `${bookedWaitingCount} bilties are booked at adda waiting for dispatch.`
                      : isUrdu
                        ? "نیا مال بک کر کے گاڑی روانہ کریں"
                        : "Book a new bilty and dispatch a truck to track live stops here."}
                  </p>
                </div>
                <Button asChild size="sm">
                  <Link href="/trips/new">{t.dashboard.dispatchTruck}</Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {activeTrips.map((tr) => {
                  const stops = tripBookings.filter((tb) => tb.trip_id === tr.id);
                  const done = stops.filter(
                    (tb) => bookingById.get(tb.booking_id)?.delivery_status === "delivered"
                  ).length;
                  const pct = stops.length > 0 ? Math.round((done / stops.length) * 100) : 0;
                  return (
                    <Link
                      key={tr.id}
                      href={`/trips/${tr.id}`}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200/90 border-l-4 border-l-sky-500 bg-white p-3.5 shadow-sm transition-all hover:border-emerald-300 hover:shadow"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span dir="ltr" className="truck-plate group-hover:border-emerald-400">
                            {tr.truck_number}
                          </span>
                          <span dir="ltr" className="font-mono text-[11px] font-semibold text-slate-500">
                            {tr.trip_number}
                          </span>
                        </div>
                        <div className="mt-2">
                          <span className="route-pill text-[11px]">
                            {tr.route_origin} → {tr.route_destination}
                          </span>
                        </div>
                        <p className="mt-1.5 truncate text-xs text-slate-600">
                          {tr.driver_name}
                        </p>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-100">
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-500">
                            {isUrdu ? "ڈلیوری" : "Stops"}
                          </span>
                          <span className="tabular-nums font-bold text-slate-800">
                            {done}/{stops.length}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Working Grid: Recent Bilties + Top Party Balances */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-slate-100 bg-white pb-4">
            <div>
              <CardTitle className="text-slate-900">{t.dashboard.recentBilties}</CardTitle>
              <CardDescription>{t.dashboard.recentBiltiesDesc}</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/bilties">
                <ClipboardList className="h-4 w-4 text-slate-600" />
                {t.dashboard.allBilties}
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {recentBookings.length === 0 ? (
              <div className="m-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
                <p className="text-sm font-medium text-slate-700">{t.bilties.noMatch}</p>
                <Button asChild className="mt-4" size="sm">
                  <Link href="/bilties/new">{t.nav.newBilty}</Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-header-slate">
                    <tr>
                      <th className="px-4 py-3 text-left">{t.bilties.biltyNoDate}</th>
                      <th className="px-4 py-3 text-left">{t.bilties.routeGoods}</th>
                      <th className="px-4 py-3 text-left">{t.bilties.gaariNo}</th>
                      <th className="px-4 py-3 text-right">{t.bilties.freightPaidDue}</th>
                      <th className="px-4 py-3 text-right">{t.common.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentBookings.map((b) => {
                      const payer = partyById.get(b.payer_party_id);
                      const trip = activeTripByBookingId.get(b.id);
                      const bal = computeBiltyBalance(b, allocations, commissionBookingIds);
                      return (
                        <tr key={b.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="px-4 py-3.5 align-top">
                            <Tooltip content={isUrdu ? "بلٹی کی تفصیل کھولیں" : "Open bilty details"}>
                              <Link
                                href={`/bilties/${b.id}`}
                                dir="ltr"
                                className="inline-block font-mono text-sm font-bold text-emerald-700 hover:underline"
                              >
                                {b.bilty_number}
                              </Link>
                            </Tooltip>
                            <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                              {formatDateKarachi(b.booking_date)}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-semibold text-slate-900">
                              {payer?.name ?? "—"}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="route-pill">
                                {b.origin} → {b.destination}
                              </span>
                              <span className="tabular-nums text-slate-500">
                                {b.package_count} pkg
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            {trip ? (
                              <Tooltip content={isUrdu ? "گاڑی کا ٹرپ کھولیں" : `Open trip ${trip.trip_number}`}>
                                <Link
                                  href={`/trips/${trip.id}`}
                                  dir="ltr"
                                  className="truck-plate transition-colors hover:border-emerald-400 hover:text-emerald-800"
                                >
                                  {trip.truck_number}
                                </Link>
                              </Tooltip>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {t.dashboard.unassigned}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <div className="tabular-nums font-bold text-slate-900">
                              {formatPkr(b.agreed_freight_paisa)}
                            </div>
                            {!bal.isCommissionOnly && bal.balanceDuePaisa > 0 && (
                              <div className="mt-0.5 text-xs font-medium text-amber-700">
                                {t.dashboard.due}{" "}
                                <span className="tabular-nums">
                                  {formatPkr(bal.balanceDuePaisa)}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <div className="flex flex-col items-end gap-1">
                              <DeliveryStatusBadge status={b.delivery_status} locale={locale} />
                              <PaymentStatusBadge status={bal.paymentStatus} locale={locale} />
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

        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-slate-900">{t.dashboard.partiesOwingTitle}</CardTitle>
            <CardDescription>{t.dashboard.partiesOwingDesc}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 p-4">
            {customerDues.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <p className="text-sm text-slate-500">{t.dashboard.noOutstandingDues}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {customerDues.slice(0, 8).map(({ party, balanceDuePaisa }) => (
                  <Link
                    key={party.id}
                    href={`/khata/${party.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-sm transition-all hover:border-emerald-300 hover:bg-emerald-50/30"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{party.name}</p>
                      {party.city && (
                        <p className="mt-0.5 text-xs text-slate-500">{party.city}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="tabular-nums block font-bold text-amber-700">
                        {formatPkr(balanceDuePaisa)}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {t.common.open} →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
