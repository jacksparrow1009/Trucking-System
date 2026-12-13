import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { buildBiltyRegisterRows } from "@/lib/search/query";
import { Button } from "@/components/ui/button";
import { BiltiesRegisterClient } from "@/components/bilties-register-client";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BiltiesRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; date?: string; status?: string; pay?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const initialQuery = (params.q ?? "").trim();
  const initialDate = (params.date ?? "").trim();
  const initialStatus = (params.status ?? "").trim();
  const initialPay = (params.pay ?? "").trim();

  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [
    { data: bookingsData },
    { data: partiesData },
    { data: tripsData },
    { data: tripBookingsData },
    { data: allocationsData },
  ] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .order("booking_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
  ]);

  const bookings = (bookingsData ?? []) as Booking[];
  const parties = (partiesData ?? []) as Party[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];

  const commissionBookingIds = getCommissionOnlyBookingIds(trips, tripBookings);
  const balanceByBookingId = new Map(
    bookings.map((b) => [b.id, computeBiltyBalance(b, allocations, commissionBookingIds)])
  );

  const initialCounts = {
    all: bookings.length,
    booked: bookings.filter((b) => b.delivery_status === "booked").length,
    inTransit: bookings.filter((b) => b.delivery_status === "in_transit").length,
    delivered: bookings.filter((b) => b.delivery_status === "delivered").length,
    freightDue: bookings.filter((b) => {
      if (b.delivery_status === "cancelled") return false;
      const bal = balanceByBookingId.get(b.id);
      return bal ? !bal.isCommissionOnly && bal.balanceDuePaisa > 0 : false;
    }).length,
  };

  const initialRows = buildBiltyRegisterRows({
    bookings,
    parties,
    trips,
    tripBookings,
    allocations,
    organizationName: ctx.organization.name,
    organizationPhone: ctx.organization.phone,
  });

  const { t } = ctx;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.bilties.registerTitle}</h1>
          <p className="text-sm text-muted-foreground">{t.bilties.registerDesc}</p>
        </div>
        <Button asChild size="lg">
          <Link href="/bilties/new">
            <PlusCircle className="h-5 w-5" />
            {t.nav.newBilty}
          </Link>
        </Button>
      </div>

      <BiltiesRegisterClient
        initialRows={initialRows}
        initialCounts={initialCounts}
        initialQuery={initialQuery}
        initialDate={initialDate}
        initialStatus={initialStatus}
        initialPay={initialPay}
      />
    </div>
  );
}
