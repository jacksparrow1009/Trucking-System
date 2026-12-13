import Link from "next/link";
import { Banknote } from "lucide-react";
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
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KhataOverviewClient } from "@/components/khata-overview-client";
import type {
  KhataCustomerRowDto,
  KhataDriverAdvanceRowDto,
  KhataTruckOwnerRowDto,
} from "@/app/api/khata/route";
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
  const asOfDate = todayKarachiDate();

  const customerRows: KhataCustomerRowDto[] = parties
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
    .sort((a, b) => b.khata.balanceDuePaisa - a.khata.balanceDuePaisa)
    .map(({ party, khata }) => ({
      party_id: party.id,
      party_name: party.name,
      party_city: party.city,
      party_phone: party.phone,
      total_billed_paisa: khata.totalBilledPaisa,
      total_received_paisa: khata.totalReceivedPaisa,
      unallocated_on_account_paisa: khata.unallocatedOnAccountPaisa,
      balance_due_paisa: khata.balanceDuePaisa,
      whatsapp_url: buildWhatsAppUrl(
        buildKhataWhatsAppMessage({
          organizationName: ctx.organization.name,
          organizationPhone: ctx.organization.phone,
          partyName: party.name,
          asOfDate,
          totalBilledPaisa: khata.totalBilledPaisa,
          totalReceivedPaisa: khata.totalReceivedPaisa,
          balanceDuePaisa: khata.balanceDuePaisa,
        }),
        party.phone
      ),
    }));

  const truckOwnerRows: KhataTruckOwnerRowDto[] = parties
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
    .sort((a, b) => b.dues.balanceDuePaisa - a.dues.balanceDuePaisa)
    .map(({ party, dues }) => ({
      party_id: party.id,
      party_name: party.name,
      party_phone: party.phone,
      party_city: party.city,
      total_agreed_hire_paisa: dues.totalAgreedHirePaisa,
      total_paid_paisa: dues.totalPaidPaisa,
      balance_due_paisa: dues.balanceDuePaisa,
    }));

  const driverAdvanceRows: KhataDriverAdvanceRowDto[] = trips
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
    )
    .map(({ trip, settlement }) => ({
      trip_id: trip.id,
      trip_number: trip.trip_number,
      truck_number: trip.truck_number,
      driver_name: trip.driver_name,
      driver_advances_issued_paisa: settlement.driverAdvancesIssuedPaisa,
      expenses_from_advance_paisa: settlement.expensesFromAdvancePaisa,
      driver_cash_returned_paisa: settlement.driverCashReturnedPaisa,
      driver_advance_outstanding_paisa: settlement.driverAdvanceOutstandingPaisa,
    }));

  const totalCustomerOwed = customerRows.reduce(
    (s, r) => s + Math.max(0, r.balance_due_paisa),
    0
  );
  const totalTruckOwnerDue = truckOwnerRows.reduce(
    (s, r) => s + Math.max(0, r.balance_due_paisa),
    0
  );
  const totalDriverAdvancesOut = driverAdvanceRows.reduce(
    (s, x) => s + Math.max(0, x.driver_advance_outstanding_paisa),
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

      <KhataOverviewClient
        initialCustomerRows={customerRows}
        initialTruckOwnerRows={truckOwnerRows}
        initialDriverAdvanceRows={driverAdvanceRows}
      />
    </div>
  );
}
