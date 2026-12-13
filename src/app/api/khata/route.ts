import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { todayKarachiDate } from "@/lib/format";
import {
  computeOwnedTripSettlement,
  computePartyKhata,
  computeTruckOwnerDues,
} from "@/lib/ledger/engine";
import { buildKhataWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { sanitizePostgrestSearch } from "@/lib/search/query";
import type {
  Booking,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
  TripExpense,
} from "@/lib/types";

export interface KhataCustomerRowDto {
  party_id: string;
  party_name: string;
  party_city: string | null;
  party_phone: string | null;
  total_billed_paisa: number;
  total_received_paisa: number;
  unallocated_on_account_paisa: number;
  balance_due_paisa: number;
  whatsapp_url: string;
}

export interface KhataTruckOwnerRowDto {
  party_id: string;
  party_name: string;
  party_phone: string | null;
  party_city: string | null;
  total_agreed_hire_paisa: number;
  total_paid_paisa: number;
  balance_due_paisa: number;
}

export interface KhataDriverAdvanceRowDto {
  trip_id: string;
  trip_number: string;
  truck_number: string;
  driver_name: string;
  driver_advances_issued_paisa: number;
  expenses_from_advance_paisa: number;
  driver_cash_returned_paisa: number;
  driver_advance_outstanding_paisa: number;
}

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  const onlyDue = searchParams.get("onlyDue") === "1";

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  let partiesQuery = supabase
    .from("parties")
    .select("*")
    .eq("organization_id", orgId)
    .order("name", { ascending: true })
    .limit(250);

  if (safeQ) {
    partiesQuery = partiesQuery.or(
      `name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,city.ilike.%${safeQ}%`
    );
  }

  const { data: partiesData, error: partiesError } = await partiesQuery;
  if (partiesError) {
    return NextResponse.json({ error: partiesError.message }, { status: 500 });
  }

  const parties = (partiesData ?? []) as Party[];
  const partyIds = parties.map((p) => p.id);

  // Also search owned trips for driver advances matching q
  let ownedTripsQuery = supabase
    .from("trips")
    .select("*")
    .eq("organization_id", orgId)
    .eq("arrangement", "owned")
    .neq("status", "cancelled")
    .order("trip_date", { ascending: false })
    .limit(100);

  if (safeQ) {
    ownedTripsQuery = ownedTripsQuery.or(
      `trip_number.ilike.%${safeQ}%,truck_number.ilike.%${safeQ}%,driver_name.ilike.%${safeQ}%`
    );
  }

  const [
    { data: bookingsData },
    { data: hiredTripsData },
    { data: ownedTripsData },
    { data: paymentsData },
    { data: allocationsData },
    { data: expensesData },
    { data: commissionTripsData },
  ] = await Promise.all([
    partyIds.length > 0
      ? supabase
          .from("bookings")
          .select("*")
          .eq("organization_id", orgId)
          .in("payer_party_id", partyIds)
      : Promise.resolve({ data: [] }),
    partyIds.length > 0
      ? supabase
          .from("trips")
          .select("*")
          .eq("organization_id", orgId)
          .in("truck_owner_party_id", partyIds)
      : Promise.resolve({ data: [] }),
    ownedTripsQuery,
    partyIds.length > 0
      ? supabase
          .from("payments")
          .select("*")
          .eq("organization_id", orgId)
          .in("party_id", partyIds)
      : Promise.resolve({ data: [] }),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
    supabase.from("trip_expenses").select("*").eq("organization_id", orgId),
    supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .eq("arrangement", "commission"),
  ]);

  const bookings = (bookingsData ?? []) as Booking[];
  const ownedTrips = (ownedTripsData ?? []) as Trip[];
  const ownedTripIds = ownedTrips.map((t) => t.id);

  const [{ data: tripBookingsData }, { data: ownedTripPaymentsData }] = await Promise.all([
    bookings.length > 0
      ? supabase
          .from("trip_bookings")
          .select("*")
          .eq("organization_id", orgId)
          .eq("is_active", true)
          .in(
            "booking_id",
            bookings.map((b) => b.id)
          )
      : Promise.resolve({ data: [] }),
    ownedTripIds.length > 0
      ? supabase
          .from("payments")
          .select("*")
          .eq("organization_id", orgId)
          .in("trip_id", ownedTripIds)
      : Promise.resolve({ data: [] }),
  ]);

  const tripMap = new Map<string, Trip>();
  for (const t of [
    ...((hiredTripsData ?? []) as Trip[]),
    ...ownedTrips,
    ...((commissionTripsData ?? []) as Trip[]),
  ]) {
    tripMap.set(t.id, t);
  }
  const allTrips = Array.from(tripMap.values());

  const paymentMap = new Map<string, Payment>();
  for (const p of [
    ...((paymentsData ?? []) as Payment[]),
    ...((ownedTripPaymentsData ?? []) as Payment[]),
  ]) {
    paymentMap.set(p.id, p);
  }
  const allPayments = Array.from(paymentMap.values());

  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const expenses = (expensesData ?? []) as TripExpense[];
  const asOfDate = todayKarachiDate();

  let customerRows: KhataCustomerRowDto[] = parties
    .map((party) => {
      const khata = computePartyKhata({
        partyId: party.id,
        bookings,
        trips: allTrips,
        tripBookings,
        payments: allPayments,
        allocations,
      });
      return { party, khata };
    })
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
          organizationName: auth.ctx.organization.name,
          organizationPhone: auth.ctx.organization.phone,
          partyName: party.name,
          asOfDate,
          totalBilledPaisa: khata.totalBilledPaisa,
          totalReceivedPaisa: khata.totalReceivedPaisa,
          balanceDuePaisa: khata.balanceDuePaisa,
        }),
        party.phone
      ),
    }));

  let truckOwnerRows: KhataTruckOwnerRowDto[] = parties
    .map((party) => ({
      party,
      dues: computeTruckOwnerDues({
        truckOwnerPartyId: party.id,
        trips: allTrips,
        payments: allPayments,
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

  let driverAdvanceRows: KhataDriverAdvanceRowDto[] = ownedTrips
    .map((trip) => ({
      trip,
      settlement: computeOwnedTripSettlement({
        tripId: trip.id,
        payments: allPayments,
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

  if (onlyDue) {
    customerRows = customerRows.filter((r) => r.balance_due_paisa > 0);
    truckOwnerRows = truckOwnerRows.filter((r) => r.balance_due_paisa > 0);
    driverAdvanceRows = driverAdvanceRows.filter((r) => r.driver_advance_outstanding_paisa > 0);
  }

  return NextResponse.json({
    customerRows,
    truckOwnerRows,
    driverAdvanceRows,
  });
}
