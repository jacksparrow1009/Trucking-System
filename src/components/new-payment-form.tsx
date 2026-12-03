"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, RefreshCw, PlusCircle, Banknote, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PartyCombobox } from "@/components/party-combobox";
import { formatDateKarachi, formatPkr, paisaToInputString, parsePkrToPaisa, todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { Party, Payment, PaymentDirection, PaymentMethod, PaymentPurpose, Trip } from "@/lib/types";

export interface AllocatableBilty {
  id: string;
  bilty_number: string;
  payer_party_id: string;
  origin: string;
  destination: string;
  booking_date: string;
  agreed_freight_paisa: number;
  balance_due_paisa: number;
}

interface NewPaymentFormProps {
  parties: Party[];
  trips: Trip[];
  openBilties: AllocatableBilty[];
  defaultPurpose?: PaymentPurpose;
  defaultPartyId?: string;
  defaultTripId?: string;
  defaultBookingId?: string;
}

const PURPOSE_DEFAULTS: Record<PaymentPurpose, { direction: PaymentDirection; label: string }> = {
  customer_freight: { direction: "receipt", label: "Customer Freight Payment (Received from Party)" },
  truck_hire_payment: { direction: "payout", label: "Truck Owner Hire Payment (Paid to Malik)" },
  commission_receipt: { direction: "receipt", label: "Commission Receipt (Commission-Only Trip)" },
  driver_advance: { direction: "payout", label: "Driver Cash Advance (Owned Gaari Trip)" },
  driver_advance_return: { direction: "receipt", label: "Driver Unused Advance Returned (Owned Gaari)" },
  trip_expense_direct: { direction: "payout", label: "Direct Trip Expense (Paid by Organization)" },
  office_expense: { direction: "payout", label: "General Adda / Organization Expense" },
  other: { direction: "receipt", label: "Other Cash / Bank Entry" },
};

export function NewPaymentForm({
  parties,
  trips,
  openBilties,
  defaultPurpose = "customer_freight",
  defaultPartyId = "",
  defaultTripId = "",
  defaultBookingId = "",
}: NewPaymentFormProps) {
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [purpose, setPurpose] = useState<PaymentPurpose>(defaultPurpose);
  const [direction, setDirection] = useState<PaymentDirection>(
    PURPOSE_DEFAULTS[defaultPurpose].direction
  );
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paymentDate, setPaymentDate] = useState(todayKarachiDate());
  const [partyId, setPartyId] = useState(defaultPartyId);
  const [tripId, setTripId] = useState(defaultTripId);
  const [amountInput, setAmountInput] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");

  const [allocInputs, setAllocInputs] = useState<Record<string, string>>(() => {
    if (defaultBookingId) {
      const target = openBilties.find((b) => b.id === defaultBookingId);
      if (target) {
        return { [target.id]: paisaToInputString(target.balance_due_paisa) };
      }
    }
    return {};
  });

  const [status, setStatus] = useState<"idle" | "saving" | "error" | "confirmed">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<{
    payment: Payment;
    allocated_paisa: number;
    unallocated_paisa: number;
    replayed: boolean;
  } | null>(null);

  const partyOpenBilties = useMemo(() => {
    if (purpose !== "customer_freight" || !partyId) return [];
    return openBilties.filter((b) => b.payer_party_id === partyId && b.balance_due_paisa > 0);
  }, [openBilties, partyId, purpose]);

  const parsedAmountPaisa = useMemo(() => {
    try {
      return amountInput.trim() ? parsePkrToPaisa(amountInput) : 0;
    } catch {
      return 0;
    }
  }, [amountInput]);

  const allocatedTotalPaisa = useMemo(() => {
    if (purpose !== "customer_freight") return 0;
    let sum = 0;
    for (const b of partyOpenBilties) {
      const raw = allocInputs[b.id];
      if (!raw?.trim()) continue;
      try {
        const p = parsePkrToPaisa(raw);
        if (p > 0) sum += p;
      } catch {
        // validated on submit
      }
    }
    return sum;
  }, [allocInputs, partyOpenBilties, purpose]);

  const unallocatedPaisa = Math.max(0, parsedAmountPaisa - allocatedTotalPaisa);

  function handlePurposeChange(next: PaymentPurpose) {
    setPurpose(next);
    if (next !== "other") {
      setDirection(PURPOSE_DEFAULTS[next].direction);
    }
  }

  function autoAllocateOldestFirst() {
    if (parsedAmountPaisa <= 0) return;
    let remaining = parsedAmountPaisa;
    const next: Record<string, string> = {};
    for (const b of partyOpenBilties) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, b.balance_due_paisa);
      if (take > 0) {
        next[b.id] = paisaToInputString(take);
        remaining -= take;
      }
    }
    setAllocInputs(next);
  }

  function resetForAnother() {
    setConfirmedPayment(null);
    setStatus("idle");
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
    setAmountInput("");
    setReferenceNo("");
    setNotes("");
    setAllocInputs({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (parsedAmountPaisa <= 0) {
      setStatus("error");
      setErrorMessage("Enter a payment amount greater than Rs 0.");
      return;
    }

    const allocations: Array<{ booking_id: string; amount_paisa: string }> = [];
    if (purpose === "customer_freight") {
      for (const b of partyOpenBilties) {
        const raw = allocInputs[b.id];
        if (!raw?.trim()) continue;
        let p = 0;
        try {
          p = parsePkrToPaisa(raw);
        } catch {
          setStatus("error");
          setErrorMessage(`Invalid allocation amount on ${b.bilty_number}`);
          return;
        }
        if (p > b.balance_due_paisa) {
          setStatus("error");
          setErrorMessage(
            `Cannot allocate ${formatPkr(p)} to ${b.bilty_number} — balance due is only ${formatPkr(b.balance_due_paisa)}.`
          );
          return;
        }
        if (p > 0) {
          allocations.push({ booking_id: b.id, amount_paisa: raw.trim() });
        }
      }
      if (allocatedTotalPaisa > parsedAmountPaisa) {
        setStatus("error");
        setErrorMessage("Total allocated across bilties cannot exceed the payment amount.");
        return;
      }
    }

    setStatus("saving");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          payment_date: paymentDate,
          direction,
          method,
          purpose,
          party_id: partyId || null,
          trip_id: tripId || null,
          amount_paisa: amountInput.trim(),
          reference_no: referenceNo,
          notes,
          allocations,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus("error");
        setErrorMessage(json.error ?? "Could not save payment. Values preserved — click Retry.");
        return;
      }

      setConfirmedPayment({
        payment: json.payment,
        allocated_paisa: json.allocated_paisa ?? allocatedTotalPaisa,
        unallocated_paisa: json.unallocated_paisa ?? unallocatedPaisa,
        replayed: Boolean(json.replayed),
      });
      setStatus("confirmed");
    } catch {
      setStatus("error");
      setErrorMessage(
        "Connection failed. Form entries are preserved — clicking Retry will NOT create a duplicate receipt."
      );
    }
  }

  if (status === "confirmed" && confirmedPayment) {
    const p = confirmedPayment.payment;
    return (
      <Card className="border-emerald-300 bg-emerald-50/60">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-6 w-6" />
            <CardTitle className="text-xl">
              {p.direction === "receipt" ? "Receipt" : "Payment"} Confirmed: {p.receipt_number}
            </CardTitle>
          </div>
          <CardDescription className="text-emerald-900">
            {formatDateKarachi(p.payment_date)} ·{" "}
            <strong className="tabular-nums">{formatPkr(p.amount_paisa)}</strong> via{" "}
            {method.replace("_", " ")}
            {p.method !== "cash" ? " (excluded from cash drawer)" : " (applied to cash drawer)"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {p.purpose === "customer_freight" && (
            <p className="tabular-nums text-sm text-emerald-950">
              Allocated to Bilties: <strong>{formatPkr(confirmedPayment.allocated_paisa)}</strong> ·
              On Account (Unallocated):{" "}
              <strong>{formatPkr(confirmedPayment.unallocated_paisa)}</strong>
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={`/payments/${p.id}/print`}>
                <Printer className="h-4 w-4" />
                Print / Save PDF Rasid
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/payments">View Payments Register</Link>
            </Button>
            {p.party_id && (
              <Button asChild variant="outline">
                <Link href={`/khata/${p.party_id}`}>Open Party Khata</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/cashbook">View Cashbook</Link>
            </Button>
            <Button type="button" variant="secondary" onClick={resetForAnother}>
              <PlusCircle className="h-4 w-4" />
              Record Another Payment
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {status === "error" && errorMessage && (
        <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{errorMessage}</span>
          <Button type="submit" size="sm" variant="destructive">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Save
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Payment Details</CardTitle>
          <CardDescription>
            Cash affects tonight&apos;s drawer total. Bank transfers, cheques, and mobile wallets update
            party/owner balances and stay out of the cash drawer.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="purpose">Purpose *</Label>
            <Select
              id="purpose"
              value={purpose}
              onChange={(e) => handlePurposeChange(e.target.value as PaymentPurpose)}
            >
              {(Object.keys(PURPOSE_DEFAULTS) as PaymentPurpose[]).map((key) => (
                <option key={key} value={key}>
                  {PURPOSE_DEFAULTS[key].label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="direction">Money Flow *</Label>
            <Select
              id="direction"
              value={direction}
              disabled={purpose !== "other"}
              onChange={(e) => setDirection(e.target.value as PaymentDirection)}
            >
              <option value="receipt">Received IN (to Organization)</option>
              <option value="payout">Paid OUT (from Organization)</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="method">Payment Method *</Label>
            <Select
              id="method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              <option value="cash">Cash (Drawer)</option>
              <option value="bank_transfer">Bank Transfer (Out of Cash Drawer)</option>
              <option value="cheque">Cheque (Out of Cash Drawer)</option>
              <option value="digital">JazzCash / EasyPaisa (Out of Cash Drawer)</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="paymentDate">Date (Karachi) *</Label>
            <Input
              id="paymentDate"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="amount">Amount (PKR) *</Label>
            <Input
              id="amount"
              type="text"
              inputMode="decimal"
              required
              placeholder="e.g. 30000"
              className="tabular-nums font-bold"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="party">
              {purpose === "truck_hire_payment"
                ? "Truck Owner (Malik) *"
                : purpose === "driver_advance" || purpose === "driver_advance_return"
                  ? "Driver (optional party link)"
                  : "Party / Customer"}
            </Label>
            <PartyCombobox
              id="party"
              parties={parties}
              value={partyId}
              showType
              allowClear
              required={
                purpose === "customer_freight" ||
                purpose === "truck_hire_payment" ||
                purpose === "commission_receipt"
              }
              placeholder="Type party or truck owner name..."
              onChange={(id) => {
                setPartyId(id);
                setAllocInputs({});
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trip">Linked Trip / Gaari (recommended for Hire / Advance / Comm.)</Label>
            <Select id="trip" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              <option value="">No trip selected</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.trip_number} · {t.truck_number} ({t.arrangement}) · {t.route_origin} →{" "}
                  {t.route_destination}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="referenceNo">Bank / Cheque / Slip Ref # (optional)</Label>
            <Input
              id="referenceNo"
              placeholder="e.g. HBL-TXN-99421"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              rows={1}
              placeholder="e.g. Part payment against Multan & Lahore bilties"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Bilty Allocation Section for Customer Freight Receipts */}
      {purpose === "customer_freight" && partyId && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Allocate to Bilties (Optional — or Leave On Account)</CardTitle>
              <CardDescription>
                Split this receipt across one or more open bilties, or leave any remainder on
                account to allocate later.
              </CardDescription>
            </div>
            {partyOpenBilties.length > 0 && parsedAmountPaisa > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={autoAllocateOldestFirst}>
                Auto-Fill Oldest First
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {partyOpenBilties.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No unpaid bilties found for this party. The entire amount will be recorded on account
                and can be allocated to future bilties later.
              </p>
            ) : (
              <div className="divide-y rounded-md border">
                {partyOpenBilties.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold">
                        {b.bilty_number}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({b.origin} → {b.destination})
                        </span>
                      </p>
                      <p className="tabular-nums text-xs text-muted-foreground">
                        {formatDateKarachi(b.booking_date)} · Freight{" "}
                        {formatPkr(b.agreed_freight_paisa)} ·{" "}
                        <strong className="text-amber-700">
                          Balance Due {formatPkr(b.balance_due_paisa)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        className="tabular-nums h-9 w-32 text-right font-semibold"
                        value={allocInputs[b.id] ?? ""}
                        onChange={(e) =>
                          setAllocInputs((prev) => ({ ...prev, [b.id]: e.target.value }))
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setAllocInputs((prev) => ({
                            ...prev,
                            [b.id]: paisaToInputString(b.balance_due_paisa),
                          }))
                        }
                      >
                        Full Due
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-4 py-2.5 text-sm">
              <span className="tabular-nums">
                Allocated: <strong>{formatPkr(allocatedTotalPaisa)}</strong>
              </span>
              <span className="tabular-nums">
                Unallocated (On Account):{" "}
                <strong className="text-primary">{formatPkr(unallocatedPaisa)}</strong>
              </span>
              {allocatedTotalPaisa > parsedAmountPaisa && (
                <span className="font-semibold text-destructive">
                  Exceeds payment amount!
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button asChild variant="outline" type="button">
          <Link href="/payments">Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={status === "saving"}>
          {status === "saving" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Posting Payment...
            </>
          ) : (
            <>
              <Banknote className="h-4 w-4" />
              Save &amp; Post Payment
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
