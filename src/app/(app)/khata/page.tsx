import Link from "next/link";
import { Banknote } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatPkr } from "@/lib/format";
import {
  computeOwnedTripSettlement,
  computePartyKhata,
  computeTruckOwnerDues,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {ctx.labels.partyKhata} &amp; {ctx.labels.truckOwnerDues}
          </h1>
          <p className="text-sm text-muted-foreground">
            Customer receivables, truck-owner payables, and driver advances are tracked separately.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/payments/new">
            <Banknote className="h-4 w-4" />
            Record Payment
          </Link>
        </Button>
      </div>

      {/* Top Totals */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Customer Freight Receivable</CardDescription>
            <CardTitle className="tabular-nums text-2xl text-amber-700">
              {formatPkr(totalCustomerOwed)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total {ctx.labels.truckOwnerDues} Payable</CardDescription>
            <CardTitle className="tabular-nums text-2xl text-sky-700">
              {formatPkr(totalTruckOwnerDue)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding Driver Cash Advances</CardDescription>
            <CardTitle className="tabular-nums text-2xl">
              {formatPkr(totalDriverAdvancesOut)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 1. Customer Khata Table */}
      <Card>
        <CardHeader>
          <CardTitle>Customer {ctx.labels.partyKhata}</CardTitle>
          <CardDescription>
            Click any party to view dated entries, running balance, and unallocated on-account receipts.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {customerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No customer parties recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Party</th>
                    <th className="px-4 py-3 text-right">Total Billed</th>
                    <th className="px-4 py-3 text-right">Received</th>
                    <th className="px-4 py-3 text-right">Unallocated (On Account)</th>
                    <th className="px-4 py-3 text-right">Balance Owed</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {customerRows.map(({ party, khata }) => (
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
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(khata.totalBilledPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-emerald-700">
                        {formatPkr(khata.totalReceivedPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-muted-foreground">
                        {formatPkr(khata.unallocatedOnAccountPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold">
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
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/khata/${party.id}`}>Statement</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Truck Owner Dues (Strictly Separate) */}
      <Card>
        <CardHeader>
          <CardTitle>{ctx.labels.truckOwnerDues} (Hired Gaaris)</CardTitle>
          <CardDescription>
            Hire agreed with outside truck owners (Maliks) vs paid and balance due.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {truckOwnerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No hired truck owner accounts yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Truck Owner (Malik)</th>
                    <th className="px-4 py-3 text-right">Agreed Hire</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance Due to Malik</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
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
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(dues.totalAgreedHirePaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-emerald-700">
                        {formatPkr(dues.totalPaidPaisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold text-sky-800">
                        {formatPkr(dues.balanceDuePaisa)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/khata/${party.id}`}>Statement</Link>
                          </Button>
                          {dues.balanceDuePaisa > 0 && (
                            <Button asChild size="sm">
                              <Link
                                href={`/payments/new?purpose=truck_hire_payment&party_id=${party.id}`}
                              >
                                Pay Malik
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
        <Card>
          <CardHeader>
            <CardTitle>Driver Cash Advances (Owned Gaaris)</CardTitle>
            <CardDescription>
              Driver advances stay outstanding until supported trip expenses and returned cash settle them.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Trip / Gaari / Driver</th>
                    <th className="px-4 py-3 text-right">Advance Issued</th>
                    <th className="px-4 py-3 text-right">Settled via Expenses</th>
                    <th className="px-4 py-3 text-right">Cash Returned</th>
                    <th className="px-4 py-3 text-right">Advance Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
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
