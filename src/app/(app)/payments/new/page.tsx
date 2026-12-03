import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { NewPaymentForm, type AllocatableBilty } from "@/components/new-payment-form";
import type {
  Booking,
  Party,
  PaymentAllocation,
  PaymentPurpose,
  Trip,
  TripBooking,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{
    purpose?: string;
    party_id?: string;
    trip_id?: string;
    booking_id?: string;
  }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [
    { data: partiesData },
    { data: tripsData },
    { data: tripBookingsData },
    { data: bookingsData },
    { data: allocationsData },
  ] = await Promise.all([
    supabase
      .from("parties")
      .select("*")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .neq("status", "cancelled")
      .order("trip_date", { ascending: false }),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .neq("delivery_status", "cancelled")
      .order("booking_date", { ascending: true }),
    supabase
      .from("payment_allocations")
      .select("*")
      .eq("organization_id", orgId)
      .eq("is_reversed", false),
  ]);

  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const commissionIds = getCommissionOnlyBookingIds(trips, tripBookings);

  const openBilties: AllocatableBilty[] = [];
  for (const b of (bookingsData ?? []) as Booking[]) {
    const bal = computeBiltyBalance(b, allocations, commissionIds);
    if (!bal.isCommissionOnly && bal.balanceDuePaisa > 0) {
      openBilties.push({
        id: b.id,
        bilty_number: b.bilty_number,
        payer_party_id: b.payer_party_id,
        origin: b.origin,
        destination: b.destination,
        booking_date: b.booking_date,
        agreed_freight_paisa: b.agreed_freight_paisa,
        balance_due_paisa: bal.balanceDuePaisa,
      });
    }
  }

  const validPurposes: PaymentPurpose[] = [
    "customer_freight",
    "truck_hire_payment",
    "commission_receipt",
    "driver_advance",
    "driver_advance_return",
    "trip_expense_direct",
    "office_expense",
    "other",
  ];
  const defaultPurpose = validPurposes.includes(params.purpose as PaymentPurpose)
    ? (params.purpose as PaymentPurpose)
    : "customer_freight";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Record Payment / Receipt</h1>
        <p className="text-sm text-muted-foreground">
          Payments and bilty allocations are saved atomically with duplicate-retry protection.
        </p>
      </div>
      <NewPaymentForm
        parties={(partiesData ?? []) as Party[]}
        trips={trips}
        openBilties={openBilties}
        defaultPurpose={defaultPurpose}
        defaultPartyId={params.party_id ?? ""}
        defaultTripId={params.trip_id ?? ""}
        defaultBookingId={params.booking_id ?? ""}
      />
    </div>
  );
}
