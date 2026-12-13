import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  MessageCircle,
  PlusCircle,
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
import { buildKhataWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/status-badges";
import { DashboardLiveSearch } from "@/components/dashboard-live-search";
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

  // Money to collect (Customer receivables) & Money to pay (Truck owner dues)
  let totalCustomerOwedPaisa = 0;
  const customerDues: Array<{
    party: Party;
    totalBilledPaisa: number;
    totalReceivedPaisa: number;
    balanceDuePaisa: number;
  }> = [];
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
        customerDues.push({
          party,
          totalBilledPaisa: khata.totalBilledPaisa,
          totalReceivedPaisa: khata.totalReceivedPaisa,
          balanceDuePaisa: khata.balanceDuePaisa,
        });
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

  // Today's Cash in Drawer
  const cashbook = computeDailyCashbook({
    targetDate: today,
    initialOpeningCashPaisa: ctx.organization.initial_opening_cash_paisa,
    payments,
    closings,
  });

  const inTransitCount = bookings.filter((b) => b.delivery_status === "in_transit").length;
  const bookedWaitingCount = bookings.filter((b) => b.delivery_status === "booked").length;
  const recentBookings = bookings.slice(0, 8);
  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

  return (
    <div className="space-y-6">
      {/* Simple Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          <p className="mt-0.5 text-sm text-slate-600">
            {ctx.organization.name} ·{" "}
            <span className="font-medium text-slate-800">
              {inTransitCount} {t.dashboard.inTransitCount}
            </span>
            {bookedWaitingCount > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="font-medium text-amber-700">
                  {bookedWaitingCount} {t.dashboard.waitingAtAdda}
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Block 1: 4 Big Color-Coded Action Tiles (Zero-Confusion Daily Tasks) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/bilties/new"
          className="group flex flex-col justify-between rounded-2xl border-2 border-emerald-200 bg-emerald-600 p-4 text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20">
            <PlusCircle className="h-6 w-6 text-white" />
          </div>
          <div className="mt-3">
            <p className="text-base font-bold leading-tight">
              {isUrdu ? "نئی بلٹی بنائیں" : `New ${ctx.labels.bilty}`}
            </p>
            <p className="mt-0.5 text-xs text-emerald-100">
              {isUrdu ? "مال بک کریں اور پرچی نکالیں" : "Book goods & print receipt"}
            </p>
          </div>
        </Link>

        <Link
          href="/trips/new"
          className="group flex flex-col justify-between rounded-2xl border-2 border-sky-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:border-sky-400 hover:bg-sky-50/40"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <Truck className="h-6 w-6" />
          </div>
          <div className="mt-3">
            <p className="text-base font-bold leading-tight text-slate-900">
              {isUrdu ? "گاڑی روانہ کریں" : "Send Truck"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {bookedWaitingCount > 0
                ? isUrdu
                  ? `${bookedWaitingCount} بلٹیاں اڈے پر منتظر`
                  : `${bookedWaitingCount} bilties waiting at adda`
                : isUrdu
                  ? "بلٹیاں لوڈ کر کے گاڑی بھیجیں"
                  : "Load bilties & dispatch"}
            </p>
          </div>
        </Link>

        <Link
          href="/payments/new?purpose=customer_freight"
          className="group flex flex-col justify-between rounded-2xl border-2 border-emerald-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:border-emerald-400 hover:bg-emerald-50/40"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <ArrowDownLeft className="h-6 w-6" />
          </div>
          <div className="mt-3">
            <p className="text-base font-bold leading-tight text-emerald-800">
              {isUrdu ? "پیسے آئے (وصولی)" : "Cash In (Received)"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {isUrdu ? "پارٹی سے کرایہ وصول کریں" : "Collect money from party"}
            </p>
          </div>
        </Link>

        <Link
          href="/payments/new?purpose=truck_hire_payment"
          className="group flex flex-col justify-between rounded-2xl border-2 border-rose-200 bg-white p-4 text-slate-900 shadow-sm transition-all hover:border-rose-400 hover:bg-rose-50/40"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <ArrowUpRight className="h-6 w-6" />
          </div>
          <div className="mt-3">
            <p className="text-base font-bold leading-tight text-rose-800">
              {isUrdu ? "پیسے دیے (ادائیگی)" : "Cash Out (Paid)"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {isUrdu ? "مالکِ گاڑی، ڈرائیور یا خرچ" : "Pay truck owner or expense"}
            </p>
          </div>
        </Link>
      </div>

      {/* Block 2: One Big Simple Live Search Bar (Instant + Full DB) */}
      <DashboardLiveSearch
        initialBilties={bookings.slice(0, 60).map((b) => ({
          id: b.id,
          bilty_number: b.bilty_number,
          booking_date: b.booking_date,
          origin: b.origin,
          destination: b.destination,
          sender_name: partyById.get(b.sender_party_id)?.name ?? "—",
          receiver_name: partyById.get(b.receiver_party_id)?.name ?? "—",
          agreed_freight_paisa: b.agreed_freight_paisa,
          delivery_status: b.delivery_status,
          truck_number: activeTripByBookingId.get(b.id)?.truck_number ?? null,
        }))}
        initialTrips={trips.slice(0, 40).map((tr) => ({
          id: tr.id,
          trip_number: tr.trip_number,
          trip_date: tr.trip_date,
          truck_number: tr.truck_number,
          driver_name: tr.driver_name,
          route_origin: tr.route_origin,
          route_destination: tr.route_destination,
          status: tr.status,
        }))}
        initialParties={parties.slice(0, 80).map((p) => ({
          id: p.id,
          name: p.name,
          party_type: p.party_type,
          phone: p.phone,
          city: p.city,
        }))}
      />

      {/* Block 3: 3 Plain Everyday Money Numbers (Lena Hai · Dena Hai · Cash in Drawer) */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-amber-500" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-bold uppercase tracking-wide text-amber-800">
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
          <CardContent className="border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
            <Link
              href="/khata"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
            >
              {t.dashboard.viewKhataOwnerDues}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-rose-500" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-bold uppercase tracking-wide text-rose-800">
                  {t.dashboard.truckOwnerDues}
                </CardDescription>
                <CardTitle className="tabular-nums mt-2 text-2xl font-extrabold text-rose-700">
                  {formatPkr(totalTruckOwnerDuePaisa)}
                </CardTitle>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200/70">
                <Truck className="h-5 w-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
            <Link
              href="/khata"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
            >
              {isUrdu ? "مالکِ گاڑی کا حساب دیکھیں" : "View & pay truck owners"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-emerald-600" />
          <CardHeader className="pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription className="text-xs font-bold uppercase tracking-wide text-emerald-800">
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
          <CardContent className="border-t border-slate-100 bg-slate-50/50 py-3 text-xs">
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

      {/* Recent Bilties + Parties Owing Money (with 1-Tap WhatsApp) */}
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
                              <Tooltip
                                content={isUrdu ? "گاڑی کا ٹرپ کھولیں" : `Open trip ${trip.trip_number}`}
                              >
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
                {customerDues.slice(0, 8).map(
                  ({ party, totalBilledPaisa, totalReceivedPaisa, balanceDuePaisa }) => {
                    const waUrl = buildWhatsAppUrl(
                      buildKhataWhatsAppMessage({
                        organizationName: ctx.organization.name,
                        organizationPhone: ctx.organization.phone,
                        partyName: party.name,
                        asOfDate: today,
                        totalBilledPaisa,
                        totalReceivedPaisa,
                        balanceDuePaisa,
                      }),
                      party.phone
                    );
                    return (
                      <div
                        key={party.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-sm transition-all hover:border-emerald-300 hover:bg-emerald-50/30"
                      >
                        <Link href={`/khata/${party.id}`} className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-900 hover:text-emerald-800">
                            {party.name}
                          </p>
                          <p className="tabular-nums mt-0.5 text-xs font-bold text-amber-700">
                            {formatPkr(balanceDuePaisa)}
                            {party.city ? (
                              <span className="font-normal text-slate-500"> · {party.city}</span>
                            ) : null}
                          </p>
                        </Link>
                        <div className="flex shrink-0 items-center gap-1">
                          <Tooltip
                            content={
                              isUrdu
                                ? "واٹس ایپ پر بقایا یاد دہانی بھیجیں"
                                : "Send WhatsApp balance reminder"
                            }
                          >
                            <Button
                              asChild
                              size="icon"
                              variant="outline"
                              aria-label="WhatsApp reminder"
                              className="h-8 w-8 border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <a href={waUrl} target="_blank" rel="noopener noreferrer">
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            </Button>
                          </Tooltip>
                          <Tooltip content={isUrdu ? "مکمل کھاتہ کھولیں" : "Open party khata"}>
                            <Button asChild size="sm" variant="outline" className="h-8 px-2.5 text-xs">
                              <Link href={`/khata/${party.id}`}>{t.common.open}</Link>
                            </Button>
                          </Tooltip>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
