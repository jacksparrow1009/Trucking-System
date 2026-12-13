import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { buildPaymentRegisterRows } from "@/lib/search/query";
import { Button } from "@/components/ui/button";
import { type OpenBiltyOption } from "@/components/payment-actions";
import { PaymentsRegisterClient } from "@/components/payments-register-client";
import type {
  Booking,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PaymentsRegisterPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [
    { data: paymentsData },
    { data: allocationsData },
    { data: partiesData },
    { data: bookingsData },
    { data: tripsData },
    { data: tripBookingsData },
  ] = await Promise.all([
    supabase
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase.from("bookings").select("*").eq("organization_id", orgId),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
  ]);

  const payments = (paymentsData ?? []) as Payment[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const parties = (partiesData ?? []) as Party[];
  const bookings = (bookingsData ?? []) as Booking[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const commissionIds = getCommissionOnlyBookingIds(trips, tripBookings);

  // Build open bilties per payer for allocating unallocated receipts later
  const openBiltiesByPayer: Record<string, OpenBiltyOption[]> = {};
  for (const b of bookings) {
    if (b.delivery_status === "cancelled") continue;
    const bal = computeBiltyBalance(b, allocations, commissionIds);
    if (!bal.isCommissionOnly && bal.balanceDuePaisa > 0) {
      const list = openBiltiesByPayer[b.payer_party_id] ?? [];
      list.push({
        id: b.id,
        bilty_number: b.bilty_number,
        destination: b.destination,
        agreed_freight_paisa: b.agreed_freight_paisa,
        balance_due_paisa: bal.balanceDuePaisa,
      });
      openBiltiesByPayer[b.payer_party_id] = list;
    }
  }

  const initialRows = buildPaymentRegisterRows({
    payments,
    allocations,
    parties,
  });

  const { t } = ctx;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.payments.title}</h1>
          <p className="text-sm text-muted-foreground">{t.payments.desc}</p>
        </div>
        <Button asChild size="lg">
          <Link href="/payments/new">
            <PlusCircle className="h-5 w-5" />
            {t.payments.recordPaymentBtn}
          </Link>
        </Button>
      </div>

      <PaymentsRegisterClient
        initialRows={initialRows}
        openBiltiesByPayer={openBiltiesByPayer}
        isOwner={ctx.isOwner}
      />
    </div>
  );
}
