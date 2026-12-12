import Link from "next/link";
import { Banknote, MessageCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatPkr, todayKarachiDate } from "@/lib/format";
import {
  computeOwnedTripSettlement,
  computePartyKhata,
  computeTruckOwnerDues,
} from "@/lib/ledger/engine";
import { buildKhataWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import type {
  Booking,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
  TripExpense,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartyKhataOverviewPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [
    { data: partiesData },
    { data: bookingsData },
    { data: tripsData },
    { data: tripBookingsData },
    { data: paymentsData },
    { data: allocationsData },
    { data: expensesData },
  ] = await Promise.all([
    supabase.from("parties").select("*").eq("organization_id", orgId).order("name"),
    supabase.from("bookings").select("*").eq("organization_id", orgId),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase.from("payments").select("*").eq("organization_id", orgId),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
    supabase.from("trip_expenses").select("*").eq("organization_id", orgId),
  ]);

  const parties = (partiesData ?? []) as Party[];
  const bookings = (bookingsData ?? []) as Booking[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const payments = (paymentsData ?? []) as Payment[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const expenses = (expensesData ?? []) as TripExpense[];

  const customerRows = parties
    .map((party) => ({
      party,
      khata: computePartyKhata({
        partyId: party.id,
        bookings,
        trips,
        tripBookings,
        payments,
        allocations,
      }),
    }))
    .filter(
      (r) =>
        r.party.party_type === "customer" ||
        r.party.party_type === "both" ||
        r.khata.entries.length > 0
    )
    .sort((a, b) => b.khata.balanceDuePaisa - a.khata.balanceDuePaisa);

  const truckOwnerRows = parties
    .map((party) => ({
      party,
      dues: computeTruckOwnerDues({
        truckOwnerPartyId: party.id,
        trips,
        payments,
      }),
    }))
    .filter(
      (r) =>
        r.party.party_type === "truck_owner" ||
        r.party.party_type === "both" ||
        r.dues.entries.length > 0
    )
    .sort((a, b) => b.dues.balanceDuePaisa - a.dues.balanceDuePaisa);

  const ownedTripsWithAdvances = trips
    .filter((t) => t.arrangement === "owned" && t.status !== "cancelled")
    .map((trip) => ({
      trip,
      settlement: computeOwnedTripSettlement({
        tripId: trip.id,
        payments,
        expenses,
      }),
    }))
    .filter(
      (x) =>
        x.settlement.driverAdvancesIssuedPaisa > 0 ||
        x.settlement.totalOperatingExpensesPaisa > 0
    );

  const totalCustomerOwed = customerRows.reduce(
    (s, r) => s + Math.max(0, r.khata.balanceDuePaisa),
    0
  );
  const totalTruckOwnerDue = truckOwnerRows.reduce(
    (s, r) => s + Math.max(0, r.dues.balanceDuePaisa),
    0
  );
  const totalDriverAdvancesOut = ownedTripsWithAdvances.reduce(
    (s, x) => s + Math.max(0, x.settlement.driverAdvanceOutstandingPaisa),
    0
  );

  const { t } = ctx;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.khata.title}</h1>
          <p className="text-sm text-muted-foreground">{t.khata.desc}</p>
        </div>
        <Button asChild size="lg">
          <Link href="/payments/new">
            <Banknote className="h-4 w-4" />
            {t.payments.recordPaymentBtn}
          </Link>
        </Button>
      </div>

      {/* Top Totals */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.khata.totalCustomerReceivable}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-amber-700">
              {formatPkr(totalCustomerOwed)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.khata.totalTruckOwnerPayable}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-sky-700">
              {formatPkr(totalTruckOwnerDue)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-slate-700" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.khata.outstandingDriverAdvances}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {formatPkr(totalDriverAdvancesOut)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 1. Customer Khata Table */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>{t.khata.customerKhataTitle}</CardTitle>
          <CardDescription>{t.khata.customerKhataDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {customerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{t.dashboard.noOutstandingDues}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.nav.parties}</th>
                    <th className="px-4 py-3 text-right">{t.khata.totalBilled}</th>
                    <th className="px-4 py-3 text-right">{t.khata.received}</th>
                    <th className="px-4 py-3 text-right">{t.khata.onAccount}</th>
                    <th className="px-4 py-3 text-right">{t.khata.balanceOwed}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerRows.map(({ party, khata }) => {
                    const waUrl = buildWhatsAppUrl(
                      buildKhataWhatsAppMessage({
                        organizationName: ctx.organization.name,
                        organizationPhone: ctx.organization.phone,
                        partyName: party.name,
                        asOfDate: todayKarachiDate(),
                        totalBilledPaisa: khata.totalBilledPaisa,
                        totalReceivedPaisa: khata.totalReceivedPaisa,
                        balanceDuePaisa: khata.balanceDuePaisa,
                      }),
                      party.phone
                    );
                    return (
                      <tr key={party.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <Link
                            href={`/khata/${party.id}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {party.name}
                          </Link>
                          {party.city && (
                            <div className="text-xs text-muted-foreground">{party.city}</div>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-end">
                          {formatPkr(khata.totalBilledPaisa)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-end text-emerald-700">
                          {formatPkr(khata.totalReceivedPaisa)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-end text-muted-foreground">
                          {formatPkr(khata.unallocatedOnAccountPaisa)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-end font-bold">
                          <span
                            className={
                              khata.balanceDuePaisa > 0
                                ? "text-amber-700"
                                : khata.balanceDuePaisa < 0
                                  ? "text-emerald-700"
                                  : "text-foreground"
                            }
                          >
                            {formatPkr(khata.balanceDuePaisa)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="flex items-center justify-end gap-1.5">
                            <Tooltip
                              content={
                                ctx.locale === "ur"
                                  ? "واٹس ایپ پر کھاتہ بقایا بھیجیں"
                                  : "Send Khata reminder on WhatsApp"
                              }
                            >
                              <Button
                                asChild
                                size="icon"
                                variant="outline"
                                aria-label="WhatsApp Khata reminder"
                                className="h-8 w-8 border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                              >
                                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                                  <MessageCircle className="h-4 w-4" />
                                </a>
                              </Button>
                            </Tooltip>
                            {khata.balanceDuePaisa > 0 && (
                              <Button asChild size="sm">
                                <Link
                                  href={`/payments/new?purpose=customer_freight&party_id=${party.id}`}
                                >
                                  {ctx.locale === "ur" ? "وصولی" : "Collect"}
                                </Link>
                              </Button>
                            )}
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/khata/${party.id}`}>{t.common.viewStatement}</Link>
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

      {/* 2. Truck Owner Dues (Strictly Separate) */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>{t.khata.truckOwnerDuesTitle}</CardTitle>
          <CardDescription>{t.khata.truckOwnerDuesDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {truckOwnerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">—</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.dashboard.truckOwnerDues}</th>
                    <th className="px-4 py-3 text-right">{t.khata.agreedHire}</th>
                    <th className="px-4 py-3 text-right">{t.khata.paid}</th>
                    <th className="px-4 py-3 text-right">{t.khata.balanceDueMalik}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {truckOwnerRows.map(({ party, dues }) => (
                    <tr key={party.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/khata/${party.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {party.name}
                        </Link>
                        {party.phone && (
                          <div className="text-xs text-muted-foreground">{party.phone}</div>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end">
                        {formatPkr(dues.totalAgreedHirePaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end text-emerald-700">
                        {formatPkr(dues.totalPaidPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end font-bold text-sky-800">
                        {formatPkr(dues.balanceDuePaisa)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="flex justify-end gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/khata/${party.id}`}>{t.common.viewStatement}</Link>
                          </Button>
                          {dues.balanceDuePaisa > 0 && (
                            <Button asChild size="sm">
                              <Link
                                href={`/payments/new?purpose=truck_hire_payment&party_id=${party.id}`}
                              >
                                {t.khata.payMalik}
                              </Link>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Owned Truck Driver Advances */}
      {ownedTripsWithAdvances.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>Driver Cash Advances (Owned Gaaris)</CardTitle>
            <CardDescription>
              Driver advances stay outstanding until supported trip expenses and returned cash settle them.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3">Trip / Gaari / Driver</th>
                    <th className="px-4 py-3 text-right">Advance Issued</th>
                    <th className="px-4 py-3 text-right">Settled via Expenses</th>
                    <th className="px-4 py-3 text-right">Cash Returned</th>
                    <th className="px-4 py-3 text-right">Advance Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ownedTripsWithAdvances.map(({ trip, settlement }) => (
                    <tr key={trip.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/trips/${trip.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {trip.trip_number} · {trip.truck_number}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          Driver: {trip.driver_name}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(settlement.driverAdvancesIssuedPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(settlement.expensesFromAdvancePaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(settlement.driverCashReturnedPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold">
                        {formatPkr(settlement.driverAdvanceOutstandingPaisa)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
