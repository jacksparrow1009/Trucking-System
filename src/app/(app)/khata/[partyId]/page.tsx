import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import { WhatsAppShareButton } from "@/components/whatsapp-share-button";
import { buildKhataWhatsAppMessage } from "@/lib/whatsapp";
import {
  computeBiltyBalance,
  computePartyKhata,
  computePaymentAllocationStatus,
  computeTruckOwnerDues,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AllocateReceiptDialog, type OpenBiltyOption } from "@/components/payment-actions";
import type {
  Booking,
  Party,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartyStatementPage({
  params,
}: {
  params: Promise<{ partyId: string }>;
}) {
  const { partyId } = await params;
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const { data: partyData } = await supabase
    .from("parties")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", partyId)
    .single();

  if (!partyData) {
    notFound();
  }
  const party = partyData as Party;

  const [
    { data: bookingsData },
    { data: tripsData },
    { data: tripBookingsData },
    { data: paymentsData },
    { data: allocationsData },
  ] = await Promise.all([
    supabase.from("bookings").select("*").eq("organization_id", orgId).eq("payer_party_id", party.id),
    supabase.from("trips").select("*").eq("organization_id", orgId),
    supabase.from("trip_bookings").select("*").eq("organization_id", orgId).eq("is_active", true),
    supabase.from("payments").select("*").eq("organization_id", orgId).eq("party_id", party.id),
    supabase.from("payment_allocations").select("*").eq("organization_id", orgId),
  ]);

  const bookings = (bookingsData ?? []) as Booking[];
  const trips = (tripsData ?? []) as Trip[];
  const tripBookings = (tripBookingsData ?? []) as TripBooking[];
  const payments = (paymentsData ?? []) as Payment[];
  const allocations = (allocationsData ?? []) as PaymentAllocation[];

  const khata = computePartyKhata({
    partyId: party.id,
    bookings,
    trips,
    tripBookings,
    payments,
    allocations,
  });

  const truckOwnerDues = computeTruckOwnerDues({
    truckOwnerPartyId: party.id,
    trips,
    payments,
  });

  const commissionIds = getCommissionOnlyBookingIds(trips, tripBookings);
  const openBilties: OpenBiltyOption[] = [];
  for (const b of bookings) {
    if (b.delivery_status === "cancelled") continue;
    const bal = computeBiltyBalance(b, allocations, commissionIds);
    if (!bal.isCommissionOnly && bal.balanceDuePaisa > 0) {
      openBilties.push({
        id: b.id,
        bilty_number: b.bilty_number,
        destination: b.destination,
        agreed_freight_paisa: b.agreed_freight_paisa,
        balance_due_paisa: bal.balanceDuePaisa,
      });
    }
  }

  const unallocatedReceipts = payments
    .filter(
      (p) =>
        !p.is_reversal &&
        !p.reversed_at &&
        p.direction === "receipt" &&
        p.purpose === "customer_freight"
    )
    .map((p) => ({ payment: p, status: computePaymentAllocationStatus(p, allocations) }))
    .filter((x) => x.status.unallocatedPaisa > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/khata"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {ctx.labels.partyKhata}
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{party.name}</h1>
          <p className="text-sm text-muted-foreground">
            {party.city ? `${party.city} · ` : ""}
            {party.phone ? `${party.phone} · ` : ""}
            Type: <span className="capitalize">{party.party_type.replace("_", " ")}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <WhatsAppShareButton
            phone={party.phone}
            label="WhatsApp Khata Summary"
            message={buildKhataWhatsAppMessage({
              organizationName: ctx.organization.name,
              organizationPhone: ctx.organization.phone,
              partyName: party.name,
              asOfDate: todayKarachiDate(),
              totalBilledPaisa: khata.totalBilledPaisa,
              totalReceivedPaisa: khata.totalReceivedPaisa,
              balanceDuePaisa: khata.balanceDuePaisa,
            })}
          />
          <Button asChild>
            <Link href={`/payments/new?purpose=customer_freight&party_id=${party.id}`}>
              <Banknote className="h-4 w-4" />
              Receive Freight Payment
            </Link>
          </Button>
          {(party.party_type === "truck_owner" ||
            party.party_type === "both" ||
            truckOwnerDues.entries.length > 0) && (
            <Button asChild variant="outline">
              <Link href={`/payments/new?purpose=truck_hire_payment&party_id=${party.id}`}>
                Pay Truck Hire
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Unallocated Receipts Banner */}
      {unallocatedReceipts.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-amber-950">
              Unallocated On-Account Receipts ({formatPkr(khata.unallocatedOnAccountPaisa)})
            </CardTitle>
            <CardDescription className="text-amber-900">
              Already counted in this party&apos;s running balance below. Allocate them to open
              bilties whenever ready without double-counting.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {unallocatedReceipts.map(({ payment, status }) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border bg-white p-3 text-sm"
              >
                <div>
                  <span className="font-mono font-semibold">{payment.receipt_number}</span> ·{" "}
                  {formatDateKarachi(payment.payment_date)} · Total{" "}
                  <span className="tabular-nums font-semibold">
                    {formatPkr(payment.amount_paisa)}
                  </span>
                </div>
                <AllocateReceiptDialog
                  paymentId={payment.id}
                  receiptNumber={payment.receipt_number}
                  unallocatedPaisa={status.unallocatedPaisa}
                  openBilties={openBilties}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Customer Freight Statement */}
      {(party.party_type === "customer" ||
        party.party_type === "both" ||
        khata.entries.length > 0) && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle>Customer Freight {ctx.labels.partyKhata} Statement</CardTitle>
              <CardDescription>
                Dated entries with exact running balance (positive = party owes organization).
              </CardDescription>
            </div>
            <div className="tabular-nums text-right">
              <p className="text-xs text-muted-foreground">Current Balance Owed</p>
              <p className="text-2xl font-extrabold text-amber-700">
                {formatPkr(khata.balanceDuePaisa)}
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {khata.entries.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No freight entries yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Particulars</th>
                      <th className="px-4 py-3 text-right">Debit (Billed)</th>
                      <th className="px-4 py-3 text-right">Credit (Received)</th>
                      <th className="px-4 py-3 text-right">Running Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {khata.entries.map((entry) => (
                      <tr
                        key={entry.id}
                        className={entry.type === "payment_reversal" ? "bg-red-50/40" : ""}
                      >
                        <td className="whitespace-nowrap px-4 py-2.5">
                          {formatDateKarachi(entry.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold">
                          {entry.reference}
                        </td>
                        <td className="px-4 py-2.5">{entry.description}</td>
                        <td className="tabular-nums px-4 py-2.5 text-right">
                          {entry.debitPaisa > 0 ? formatPkr(entry.debitPaisa) : "—"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right text-emerald-700">
                          {entry.creditPaisa > 0 ? formatPkr(entry.creditPaisa) : "—"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-bold">
                          {formatPkr(entry.runningBalancePaisa)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Truck Owner Hire Statement (Separate Ledger) */}
      {(party.party_type === "truck_owner" ||
        party.party_type === "both" ||
        truckOwnerDues.entries.length > 0) && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle>{ctx.labels.truckOwnerDues} Statement</CardTitle>
              <CardDescription>
                Separate payable ledger for hired trucks (positive = organization owes truck owner).
              </CardDescription>
            </div>
            <div className="tabular-nums text-right">
              <p className="text-xs text-muted-foreground">Balance Due to Malik</p>
              <p className="text-2xl font-extrabold text-sky-800">
                {formatPkr(truckOwnerDues.balanceDuePaisa)}
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {truckOwnerDues.entries.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No hired trips for this owner yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Particulars</th>
                      <th className="px-4 py-3 text-right">Hire Agreed</th>
                      <th className="px-4 py-3 text-right">Paid</th>
                      <th className="px-4 py-3 text-right">Running Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {truckOwnerDues.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          {formatDateKarachi(entry.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold">
                          {entry.reference}
                        </td>
                        <td className="px-4 py-2.5">{entry.description}</td>
                        <td className="tabular-nums px-4 py-2.5 text-right">
                          {entry.creditPaisa > 0 ? formatPkr(entry.creditPaisa) : "—"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right text-emerald-700">
                          {entry.debitPaisa > 0 ? formatPkr(entry.debitPaisa) : "—"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-bold">
                          {formatPkr(entry.runningBalanceDuePaisa)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
