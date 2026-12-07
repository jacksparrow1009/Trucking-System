import Link from "next/link";
import { PlusCircle, Printer } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import {
  computeBiltyBalance,
  computePaymentAllocationStatus,
  formatMethodLabel,
  formatPurposeLabel,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import {
  AllocateReceiptDialog,
  ReversePaymentDialog,
  type OpenBiltyOption,
} from "@/components/payment-actions";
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
      .order("created_at", { ascending: false }),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase.from("bookings").select("*").eq("organization_id", orgId),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
  ]);

  const payments = (paymentsData ?? []) as Payment[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));
  const bookings = (bookingsData ?? []) as Booking[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const commissionIds = getCommissionOnlyBookingIds(trips, tripBookings);

  // Build open bilties per payer for allocating unallocated receipts later
  const openBiltiesByPayer = new Map<string, OpenBiltyOption[]>();
  for (const b of bookings) {
    if (b.delivery_status === "cancelled") continue;
    const bal = computeBiltyBalance(b, allocations, commissionIds);
    if (!bal.isCommissionOnly && bal.balanceDuePaisa > 0) {
      const list = openBiltiesByPayer.get(b.payer_party_id) ?? [];
      list.push({
        id: b.id,
        bilty_number: b.bilty_number,
        destination: b.destination,
        agreed_freight_paisa: b.agreed_freight_paisa,
        balance_due_paisa: bal.balanceDuePaisa,
      });
      openBiltiesByPayer.set(b.payer_party_id, list);
    }
  }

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

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {t.payments.noPayments}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.payments.receiptDate}</th>
                    <th className="px-4 py-3 text-left">{t.payments.partyPurpose}</th>
                    <th className="px-4 py-3 text-left">{t.payments.method}</th>
                    <th className="px-4 py-3 text-right">{t.common.amount}</th>
                    <th className="px-4 py-3 text-left">{t.payments.allocationStatus}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => {
                    const party = p.party_id ? partyById.get(p.party_id) : null;
                    const allocStatus = computePaymentAllocationStatus(p, allocations);
                    const canAllocate =
                      !p.is_reversal &&
                      !p.reversed_at &&
                      p.direction === "receipt" &&
                      p.purpose === "customer_freight" &&
                      allocStatus.unallocatedPaisa > 0 &&
                      p.party_id !== null;
                    const canReverse = ctx.isOwner && !p.is_reversal && !p.reversed_at;

                    return (
                      <tr
                        key={p.id}
                        className={
                          p.is_reversal
                            ? "bg-red-50/40"
                            : p.reversed_at
                              ? "opacity-65"
                              : "hover:bg-muted/30"
                        }
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono font-semibold">{p.receipt_number}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatDateKarachi(p.payment_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {party ? (
                              <Link
                                href={`/khata/${party.id}`}
                                className="hover:text-primary hover:underline"
                              >
                                {party.name}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatPurposeLabel(p.purpose)}
                            {p.notes ? ` · ${p.notes}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <Badge variant={p.method === "cash" ? "default" : "outline"}>
                            {formatMethodLabel(p.method)}
                          </Badge>
                          {p.reference_no && (
                            <div className="mt-0.5 text-xs text-muted-foreground">
                              Ref: {p.reference_no}
                            </div>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right align-top font-bold">
                          <span
                            className={
                              p.direction === "receipt" ? "text-emerald-700" : "text-red-700"
                            }
                          >
                            {p.direction === "receipt" ? "+" : "-"}
                            {formatPkr(p.amount_paisa)}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-xs">
                          {p.is_reversal ? (
                            <Badge variant="destructive">Linked Reversal</Badge>
                          ) : p.reversed_at ? (
                            <div>
                              <Badge variant="destructive">Reversed</Badge>
                              {p.reversal_reason && (
                                <p className="mt-1 text-muted-foreground">{p.reversal_reason}</p>
                              )}
                            </div>
                          ) : p.purpose === "customer_freight" ? (
                            <div className="tabular-nums">
                              <div>Allocated: {formatPkr(allocStatus.allocatedPaisa)}</div>
                              {allocStatus.unallocatedPaisa > 0 && (
                                <div className="font-semibold text-amber-700">
                                  On Account: {formatPkr(allocStatus.unallocatedPaisa)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="success">Posted</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Tooltip content={ctx.locale === "ur" ? "رسید پرنٹ / پی ڈی ایف" : "Print Rasid / Save PDF"}>
                              <Button asChild size="icon" variant="ghost" aria-label="Print Rasid">
                                <Link href={`/payments/${p.id}/print`}>
                                  <Printer className="h-4 w-4" />
                                </Link>
                              </Button>
                            </Tooltip>
                            {canAllocate && p.party_id && (
                              <AllocateReceiptDialog
                                paymentId={p.id}
                                receiptNumber={p.receipt_number}
                                unallocatedPaisa={allocStatus.unallocatedPaisa}
                                openBilties={openBiltiesByPayer.get(p.party_id) ?? []}
                              />
                            )}
                            {canReverse && (
                              <ReversePaymentDialog
                                paymentId={p.id}
                                receiptNumber={p.receipt_number}
                                amountPaisa={p.amount_paisa}
                              />
                            )}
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
