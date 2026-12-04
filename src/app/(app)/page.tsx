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
  const recentBookings = bookings.slice(0, 8);
  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

  return (
    <div className="space-y-6">
      {/* Header + Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.dashboard.title}</h1>
          <p className="text-sm text-muted-foreground">
            {ctx.organization.name} · {t.common.today}: {formatDateKarachi(today)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link href="/bilties/new">
              <PlusCircle className="h-5 w-5" />
              {isUrdu ? t.nav.newBilty : `New ${ctx.labels.bilty}`}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/payments/new">
              <Banknote className="h-4 w-4" />
              {t.dashboard.recordPayment}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/trips/new">
              <Truck className="h-4 w-4" />
              {t.dashboard.dispatchTruck}
            </Link>
          </Button>
        </div>
      </div>

      {/* Question 1: Quick Search Bar */}
      <Card className="border-primary/30 bg-primary/[0.03]">
        <CardContent className="p-4">
          <form action="/bilties" method="GET" className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                name="q"
                type="search"
                placeholder={t.dashboard.searchPlaceholder}
                className="flex h-10 w-full rounded-md border border-input bg-card pe-3 ps-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <Button type="submit" variant="secondary">
              {t.dashboard.searchButton}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* The Three Everyday Questions at a Glance */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>{t.dashboard.maalGaariStatus}</span>
              <Truck className="h-4 w-4 text-primary" />
            </CardDescription>
            <CardTitle className="text-2xl">
              <span className="tabular-nums">{inTransitCount}</span> {t.dashboard.inTransitCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              {bookedWaitingCount} {t.dashboard.waitingAtAdda}
            </p>
            <Link
              href="/trips"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              {t.dashboard.openTripsDeliveries}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>{t.dashboard.khataReceivable}</span>
              <BookOpen className="h-4 w-4 text-amber-600" />
            </CardDescription>
            <CardTitle className="tabular-nums text-2xl text-amber-700">
              {formatPkr(totalCustomerOwedPaisa)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              {t.dashboard.truckOwnerDues}:{" "}
              <span className="tabular-nums font-semibold text-foreground">
                {formatPkr(totalTruckOwnerDuePaisa)}
              </span>
            </p>
            <Link
              href="/khata"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              {t.dashboard.viewKhataOwnerDues}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>{t.dashboard.expectedCashTonight}</span>
              <Wallet className="h-4 w-4 text-emerald-700" />
            </CardDescription>
            <CardTitle className="tabular-nums text-2xl text-emerald-700">
              {formatPkr(cashbook.expectedClosingPaisa)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              {t.dashboard.cashIn}:{" "}
              <span className="tabular-nums">{formatPkr(cashbook.cashReceivedPaisa)}</span> ·{" "}
              {t.dashboard.cashOut}:{" "}
              <span className="tabular-nums">{formatPkr(cashbook.cashPaidPaisa)}</span>
            </p>
            <Link
              href="/cashbook"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              {t.dashboard.openCashbookClose}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Main Working Grid: Recent Bilties + Top Party Balances */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{t.dashboard.recentBilties}</CardTitle>
              <CardDescription>{t.dashboard.recentBiltiesDesc}</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/bilties">
                <ClipboardList className="h-4 w-4" />
                {t.dashboard.allBilties}
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentBookings.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium">{t.bilties.noMatch}</p>
                <Button asChild className="mt-4" size="sm">
                  <Link href="/bilties/new">{t.nav.newBilty}</Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead className="border-b text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pe-3 text-start">{t.bilties.biltyNoDate}</th>
                      <th className="py-2 pe-3 text-start">{t.bilties.routeGoods}</th>
                      <th className="py-2 pe-3 text-start">{t.bilties.gaariNo}</th>
                      <th className="py-2 pe-3 text-end">{t.bilties.freightPaidDue}</th>
                      <th className="py-2 text-end">{t.common.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recentBookings.map((b) => {
                      const payer = partyById.get(b.payer_party_id);
                      const trip = activeTripByBookingId.get(b.id);
                      const bal = computeBiltyBalance(b, allocations, commissionBookingIds);
                      return (
                        <tr key={b.id} className="hover:bg-muted/40">
                          <td className="py-3 pe-3 align-top">
                            <Link
                              href={`/bilties/${b.id}`}
                              dir="ltr"
                              className="inline-block font-semibold text-primary hover:underline"
                            >
                              {b.bilty_number}
                            </Link>
                            <div className="text-xs text-muted-foreground">
                              {formatDateKarachi(b.booking_date)}
                            </div>
                          </td>
                          <td className="py-3 pe-3 align-top">
                            <div className="font-medium">{payer?.name ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">
                              {b.origin} → {b.destination} · {b.package_count} pkg
                            </div>
                          </td>
                          <td className="py-3 pe-3 align-top">
                            {trip ? (
                              <Link
                                href={`/trips/${trip.id}`}
                                dir="ltr"
                                className="inline-block font-mono text-xs font-semibold text-foreground hover:text-primary hover:underline"
                              >
                                {trip.truck_number}
                              </Link>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {t.dashboard.unassigned}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pe-3 text-end align-top">
                            <div className="tabular-nums font-semibold">
                              {formatPkr(b.agreed_freight_paisa)}
                            </div>
                            {!bal.isCommissionOnly && bal.balanceDuePaisa > 0 && (
                              <div className="text-xs text-amber-700">
                                {t.dashboard.due}{" "}
                                <span className="tabular-nums">
                                  {formatPkr(bal.balanceDuePaisa)}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 text-end align-top">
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

        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.partiesOwingTitle}</CardTitle>
            <CardDescription>{t.dashboard.partiesOwingDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {customerDues.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">{t.dashboard.noOutstandingDues}</p>
            ) : (
              <div className="divide-y">
                {customerDues.slice(0, 8).map(({ party, balanceDuePaisa }) => (
                  <Link
                    key={party.id}
                    href={`/khata/${party.id}`}
                    className="flex items-center justify-between py-2.5 text-sm hover:bg-muted/40"
                  >
                    <div className="min-w-0 pe-2">
                      <p className="truncate font-medium text-foreground">{party.name}</p>
                      {party.city && (
                        <p className="text-xs text-muted-foreground">{party.city}</p>
                      )}
                    </div>
                    <span className="tabular-nums shrink-0 font-semibold text-amber-700">
                      {formatPkr(balanceDuePaisa)}
                    </span>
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
