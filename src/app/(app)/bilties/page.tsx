import Link from "next/link";
import { PlusCircle, Printer, Search } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/status-badges";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BiltiesRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; date?: string; status?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const query = (params.q ?? "").trim().toLowerCase();
  const filterDate = (params.date ?? "").trim();
  const filterStatus = (params.status ?? "").trim();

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
      .order("created_at", { ascending: false }),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
  ]);

  const bookings = (bookingsData ?? []) as Booking[];
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];

  const tripById = new Map(trips.map((t) => [t.id, t]));
  const activeTripByBookingId = new Map(
    tripBookings.map((tb) => [tb.booking_id, tripById.get(tb.trip_id) ?? null])
  );
  const commissionBookingIds = getCommissionOnlyBookingIds(trips, tripBookings);

  const filtered = bookings.filter((b) => {
    if (filterDate && b.booking_date !== filterDate) return false;
    if (filterStatus && b.delivery_status !== filterStatus) return false;
    if (!query) return true;

    const senderName = partyById.get(b.sender_party_id)?.name.toLowerCase() ?? "";
    const receiverName = partyById.get(b.receiver_party_id)?.name.toLowerCase() ?? "";
    const payerName = partyById.get(b.payer_party_id)?.name.toLowerCase() ?? "";
    const trip = activeTripByBookingId.get(b.id);
    const truckNo = trip?.truck_number.toLowerCase() ?? "";

    return (
      b.bilty_number.toLowerCase().includes(query) ||
      b.origin.toLowerCase().includes(query) ||
      b.destination.toLowerCase().includes(query) ||
      b.goods_description.toLowerCase().includes(query) ||
      senderName.includes(query) ||
      receiverName.includes(query) ||
      payerName.includes(query) ||
      truckNo.includes(query)
    );
  });

  const { t, locale } = ctx;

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

      {/* Search & Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={params.q ?? ""}
                placeholder={t.dashboard.searchPlaceholder}
                className="ps-9"
              />
            </div>
            <Input name="date" type="date" defaultValue={filterDate} />
            <div className="flex gap-2">
              <select
                name="status"
                defaultValue={filterStatus}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">{t.bilties.allStatuses}</option>
                <option value="booked">{t.status.booked}</option>
                <option value="in_transit">{t.status.inTransit}</option>
                <option value="delivered">{t.status.delivered}</option>
              </select>
              <Button type="submit">{t.common.filter}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Register Table */}
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t.bilties.noMatch}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-start">{t.bilties.biltyNoDate}</th>
                    <th className="px-4 py-3 text-start">{t.bilties.senderReceiverPayer}</th>
                    <th className="px-4 py-3 text-start">{t.bilties.routeGoods}</th>
                    <th className="px-4 py-3 text-start">{t.bilties.gaariNo}</th>
                    <th className="px-4 py-3 text-end">{t.bilties.freightPaidDue}</th>
                    <th className="px-4 py-3 text-end">{t.common.status}</th>
                    <th className="px-4 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((b) => {
                    const sender = partyById.get(b.sender_party_id);
                    const receiver = partyById.get(b.receiver_party_id);
                    const payer = partyById.get(b.payer_party_id);
                    const trip = activeTripByBookingId.get(b.id);
                    const bal = computeBiltyBalance(b, allocations, commissionBookingIds);
                    return (
                      <tr key={b.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 align-top">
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
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {sender?.name ?? "—"} → {receiver?.name ?? "—"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <Link
                              href={`/khata/${b.payer_party_id}`}
                              className="underline hover:text-primary"
                            >
                              {payer?.name ?? "—"}
                            </Link>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {b.origin} → {b.destination}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {b.package_count} pkg · {b.goods_description}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          {trip ? (
                            <Link
                              href={`/trips/${trip.id}`}
                              dir="ltr"
                              className="inline-block font-mono text-xs font-semibold hover:text-primary hover:underline"
                            >
                              {trip.truck_number}
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {t.dashboard.unassigned}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end align-top">
                          <div className="tabular-nums font-semibold">
                            {formatPkr(b.agreed_freight_paisa)}
                          </div>
                          {!bal.isCommissionOnly && (
                            <div className="text-xs text-muted-foreground">
                              <span className="tabular-nums">{formatPkr(bal.allocatedPaisa)}</span> ·{" "}
                              <span
                                className={
                                  bal.balanceDuePaisa > 0
                                    ? "font-semibold text-amber-700"
                                    : "text-emerald-700"
                                }
                              >
                                {t.dashboard.due}{" "}
                                <span className="tabular-nums">{formatPkr(bal.balanceDuePaisa)}</span>
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end align-top">
                          <div className="flex flex-col items-end gap-1">
                            <DeliveryStatusBadge status={b.delivery_status} locale={locale} />
                            <PaymentStatusBadge status={bal.paymentStatus} locale={locale} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-end align-top">
                          <div className="flex justify-end gap-1">
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/bilties/${b.id}`}>{t.common.open}</Link>
                            </Button>
                            <Button asChild size="icon" variant="ghost" title={t.common.printPdf}>
                              <Link href={`/bilties/${b.id}/print`}>
                                <Printer className="h-4 w-4" />
                              </Link>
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
    </div>
  );
}
