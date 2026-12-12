import Link from "next/link";
import { MessageCircle, PlusCircle, Printer, Search } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { computeBiltyBalance, getCommissionOnlyBookingIds } from "@/lib/ledger/engine";
import { buildBiltyWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/status-badges";
import type { Booking, Party, PaymentAllocation, Trip, TripBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BiltiesRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; date?: string; status?: string; pay?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const query = (params.q ?? "").trim().toLowerCase();
  const filterDate = (params.date ?? "").trim();
  const filterStatus = (params.status ?? "").trim();
  const filterPay = (params.pay ?? "").trim();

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

  const balanceByBookingId = new Map(
    bookings.map((b) => [b.id, computeBiltyBalance(b, allocations, commissionBookingIds)])
  );

  const bookedCount = bookings.filter((b) => b.delivery_status === "booked").length;
  const transitCount = bookings.filter((b) => b.delivery_status === "in_transit").length;
  const deliveredCount = bookings.filter((b) => b.delivery_status === "delivered").length;
  const freightDueCount = bookings.filter((b) => {
    if (b.delivery_status === "cancelled") return false;
    const bal = balanceByBookingId.get(b.id);
    return bal ? !bal.isCommissionOnly && bal.balanceDuePaisa > 0 : false;
  }).length;

  const filtered = bookings.filter((b) => {
    if (filterDate && b.booking_date !== filterDate) return false;
    if (filterStatus && b.delivery_status !== filterStatus) return false;
    if (filterPay === "due") {
      if (b.delivery_status === "cancelled") return false;
      const bal = balanceByBookingId.get(b.id);
      if (!bal || bal.isCommissionOnly || bal.balanceDuePaisa <= 0) return false;
    }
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

  const filteredFreightPaisa = filtered.reduce((sum, b) => sum + b.agreed_freight_paisa, 0);
  const filteredDuePaisa = filtered.reduce((sum, b) => {
    if (b.delivery_status === "cancelled") return sum;
    const bal = balanceByBookingId.get(b.id);
    return sum + (bal && !bal.isCommissionOnly ? Math.max(0, bal.balanceDuePaisa) : 0);
  }, 0);

  const { t, locale } = ctx;
  const isUrdu = locale === "ur";

  const presetViews = [
    {
      id: "all",
      href: "/bilties",
      label: isUrdu ? "تمام بلٹیاں" : "All Bilties",
      count: bookings.length,
      active: !filterStatus && !filterPay,
    },
    {
      id: "booked",
      href: "/bilties?status=booked",
      label: t.status.booked,
      count: bookedCount,
      active: filterStatus === "booked",
    },
    {
      id: "in_transit",
      href: "/bilties?status=in_transit",
      label: t.status.inTransit,
      count: transitCount,
      active: filterStatus === "in_transit",
    },
    {
      id: "delivered",
      href: "/bilties?status=delivered",
      label: t.status.delivered,
      count: deliveredCount,
      active: filterStatus === "delivered",
    },
    {
      id: "due",
      href: "/bilties?pay=due",
      label: isUrdu ? "بقایا کرایہ" : "Freight Due",
      count: freightDueCount,
      active: filterPay === "due",
    },
  ];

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

      {/* Real-world TMS Preset Filter Tabs + Summary Metrics */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {presetViews.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab.active
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[11px] ${
                  tab.active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span>
            {isUrdu ? "مجموعی کرایہ" : "Total Freight"}:{" "}
            <strong className="tabular-nums text-slate-900">
              {formatPkr(filteredFreightPaisa)}
            </strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            {isUrdu ? "واجب الوصول" : "Total Due"}:{" "}
            <strong className="tabular-nums text-amber-700">{formatPkr(filteredDuePaisa)}</strong>
          </span>
        </div>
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
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t.bilties.noMatch}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.bilties.biltyNoDate}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.senderReceiverPayer}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.routeGoods}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.gaariNo}</th>
                    <th className="px-4 py-3 text-right">{t.bilties.freightPaidDue}</th>
                    <th className="px-4 py-3 text-right">{t.common.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((b) => {
                    const sender = partyById.get(b.sender_party_id);
                    const receiver = partyById.get(b.receiver_party_id);
                    const payer = partyById.get(b.payer_party_id);
                    const trip = activeTripByBookingId.get(b.id);
                    const bal = computeBiltyBalance(b, allocations, commissionBookingIds);
                    const waUrl = buildWhatsAppUrl(
                      buildBiltyWhatsAppMessage({
                        organizationName: ctx.organization.name,
                        organizationPhone: ctx.organization.phone,
                        biltyNumber: b.bilty_number,
                        bookingDate: b.booking_date,
                        senderName: sender?.name ?? "—",
                        receiverName: receiver?.name ?? "—",
                        origin: b.origin,
                        destination: b.destination,
                        packageCount: b.package_count,
                        goodsDescription: b.goods_description,
                        truckNumber: trip?.truck_number ?? null,
                        driverName: trip?.driver_name ?? null,
                        agreedFreightPaisa: bal.agreedFreightPaisa,
                        balanceDuePaisa: bal.balanceDuePaisa,
                        deliveryStatus: b.delivery_status,
                        isCommissionOnly: bal.isCommissionOnly,
                      }),
                      b.sender_phone || sender?.phone || b.receiver_phone || receiver?.phone
                    );
                    return (
                      <tr key={b.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 align-top">
                          <Tooltip content={locale === "ur" ? "بلٹی کی تفصیل کھولیں" : "Open bilty details"}>
                            <Link
                              href={`/bilties/${b.id}`}
                              dir="ltr"
                              className="inline-block font-mono font-bold text-emerald-700 hover:underline"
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
                            {sender?.name ?? "—"} → {receiver?.name ?? "—"}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            <Link
                              href={`/khata/${b.payer_party_id}`}
                              className="underline decoration-slate-300 underline-offset-2 hover:text-emerald-700"
                            >
                              {payer?.name ?? "—"}
                            </Link>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className="route-pill">
                            {b.origin} → {b.destination}
                          </span>
                          <div className="mt-1 text-xs text-slate-500">
                            <span className="tabular-nums font-medium text-slate-700">
                              {b.package_count} pkg
                            </span>{" "}
                            · {b.goods_description}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {trip ? (
                            <Tooltip content={locale === "ur" ? "گاڑی کا ٹرپ کھولیں" : `Open trip ${trip.trip_number}`}>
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
                          {!bal.isCommissionOnly && (
                            <div className="mt-0.5 text-xs text-slate-500">
                              <span className="tabular-nums">{formatPkr(bal.allocatedPaisa)}</span> ·{" "}
                              <span
                                className={
                                  bal.balanceDuePaisa > 0
                                    ? "font-semibold text-amber-700"
                                    : "font-medium text-emerald-700"
                                }
                              >
                                {t.dashboard.due}{" "}
                                <span className="tabular-nums">{formatPkr(bal.balanceDuePaisa)}</span>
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
                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="flex justify-end gap-1">
                            <Tooltip content={locale === "ur" ? "بلٹی کی تفصیل اور ڈلیوری دیکھیں" : "Open bilty details & delivery"}>
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/bilties/${b.id}`}>{t.common.open}</Link>
                              </Button>
                            </Tooltip>
                            <Tooltip content={t.common.printPdf}>
                              <Button asChild size="icon" variant="ghost" aria-label={t.common.printPdf}>
                                <Link href={`/bilties/${b.id}/print`}>
                                  <Printer className="h-4 w-4" />
                                </Link>
                              </Button>
                            </Tooltip>
                            <Tooltip
                              content={
                                isUrdu
                                  ? "واٹس ایپ پر بلٹی تفصیل بھیجیں"
                                  : "Send Bilty details on WhatsApp"
                              }
                            >
                              <Button
                                asChild
                                size="icon"
                                variant="ghost"
                                aria-label="Share on WhatsApp"
                                className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                              >
                                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                                  <MessageCircle className="h-4 w-4" />
                                </a>
                              </Button>
                            </Tooltip>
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
