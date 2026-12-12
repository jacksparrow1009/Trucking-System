"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Loader2,
  PlusCircle,
  Printer,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FieldError,
  fieldErrorClass,
  focusFirstInvalidField,
  type FieldErrors,
} from "@/components/ui/field-error";
import { PartyCombobox } from "@/components/party-combobox";
import { useI18n } from "@/components/i18n-provider";
import {
  formatDateKarachi,
  formatPkr,
  paisaToInputString,
  parsePkrToPaisa,
  todayKarachiDate,
} from "@/lib/format";
import { cn, generateIdempotencyKey } from "@/lib/utils";
import type {
  Party,
  Payment,
  PaymentDirection,
  PaymentMethod,
  PaymentPurpose,
  Trip,
} from "@/lib/types";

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

const PURPOSE_DIRECTION: Record<PaymentPurpose, PaymentDirection> = {
  customer_freight: "receipt",
  truck_hire_payment: "payout",
  commission_receipt: "receipt",
  driver_advance: "payout",
  driver_advance_return: "receipt",
  trip_expense_direct: "payout",
  office_expense: "payout",
  other: "receipt",
};

const RECEIPT_PURPOSES: PaymentPurpose[] = [
  "customer_freight",
  "commission_receipt",
  "driver_advance_return",
  "other",
];

const PAYOUT_PURPOSES: PaymentPurpose[] = [
  "truck_hire_payment",
  "driver_advance",
  "trip_expense_direct",
  "office_expense",
];

export function NewPaymentForm({
  parties,
  trips,
  openBilties,
  defaultPurpose = "customer_freight",
  defaultPartyId = "",
  defaultTripId = "",
  defaultBookingId = "",
}: NewPaymentFormProps) {
  const { isUrdu, f } = useI18n();
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [purpose, setPurpose] = useState<PaymentPurpose>(defaultPurpose);
  const [direction, setDirection] = useState<PaymentDirection>(PURPOSE_DIRECTION[defaultPurpose]);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paymentDate, setPaymentDate] = useState(todayKarachiDate());
  const [partyId, setPartyId] = useState(defaultPartyId);
  const [tripId, setTripId] = useState(defaultTripId);
  const [amountInput, setAmountInput] = useState(() => {
    if (defaultBookingId) {
      const target = openBilties.find((b) => b.id === defaultBookingId);
      if (target) return paisaToInputString(target.balance_due_paisa);
    }
    return "";
  });
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [showOptional, setShowOptional] = useState(Boolean(defaultTripId));
  const [manualSplit, setManualSplit] = useState(Boolean(defaultBookingId));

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
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<"paymentDate" | "amount" | "party" | "trip">
  >({});
  const [confirmedPayment, setConfirmedPayment] = useState<{
    payment: Payment;
    allocated_paisa: number;
    unallocated_paisa: number;
    replayed: boolean;
  } | null>(null);

  const purposeLabels: Record<PaymentPurpose, string> = {
    customer_freight: f.paymentForm.purposeCustomerFreight,
    truck_hire_payment: f.paymentForm.purposeTruckHire,
    commission_receipt: f.paymentForm.purposeCommission,
    driver_advance: f.paymentForm.purposeDriverAdvance,
    driver_advance_return: f.paymentForm.purposeDriverReturn,
    trip_expense_direct: f.paymentForm.purposeTripExpenseDirect,
    office_expense: f.paymentForm.purposeOrgExpense,
    other: f.paymentForm.purposeOther,
  };

  const partyOpenBilties = useMemo(() => {
    if (purpose !== "customer_freight" || !partyId) return [];
    return openBilties
      .filter((b) => b.payer_party_id === partyId && b.balance_due_paisa > 0)
      .sort((a, b) => a.booking_date.localeCompare(b.booking_date));
  }, [openBilties, partyId, purpose]);

  let parsedAmountPaisa = 0;
  try {
    if (amountInput.trim()) {
      parsedAmountPaisa = parsePkrToPaisa(amountInput);
    }
  } catch {
    parsedAmountPaisa = 0;
  }

  // Automatically allocate receipts to oldest unpaid bilties unless user chose manual split
  useEffect(() => {
    if (purpose !== "customer_freight" || manualSplit) return;
    if (!partyId || parsedAmountPaisa <= 0 || partyOpenBilties.length === 0) {
      setAllocInputs({});
      return;
    }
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
  }, [purpose, partyId, parsedAmountPaisa, partyOpenBilties, manualSplit]);

  const allocatedTotalPaisa = useMemo(() => {
    if (purpose !== "customer_freight") return 0;
    let sum = 0;
    for (const b of partyOpenBilties) {
      const val = allocInputs[b.id];
      if (!val?.trim()) continue;
      try {
        sum += parsePkrToPaisa(val);
      } catch {
        // handled on submit
      }
    }
    return sum;
  }, [allocInputs, partyOpenBilties, purpose]);

  const unallocatedPaisa = Math.max(0, parsedAmountPaisa - allocatedTotalPaisa);

  function switchCashFlow(nextDir: PaymentDirection) {
    setDirection(nextDir);
    if (nextDir === "receipt" && !RECEIPT_PURPOSES.includes(purpose)) {
      setPurpose("customer_freight");
    } else if (nextDir === "payout" && !PAYOUT_PURPOSES.includes(purpose)) {
      setPurpose("truck_hire_payment");
    }
    setFieldErrors({});
  }

  function handlePurposeChange(next: PaymentPurpose) {
    setPurpose(next);
    if (next !== "other") {
      setDirection(PURPOSE_DIRECTION[next]);
    }
    setFieldErrors({});
  }

  function autoAllocateOldestFirst() {
    setManualSplit(false);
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
    setFieldErrors({});
    setIdempotencyKey(generateIdempotencyKey());
    setAmountInput("");
    setReferenceNo("");
    setNotes("");
    setManualSplit(false);
    setAllocInputs({});
  }

  const tripNeeded =
    purpose === "driver_advance" ||
    purpose === "driver_advance_return" ||
    purpose === "commission_receipt" ||
    purpose === "trip_expense_direct";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const nextErrors: FieldErrors<"paymentDate" | "amount" | "party" | "trip"> = {};
    if (!paymentDate) {
      nextErrors.paymentDate = isUrdu
        ? "براہ کرم ادائیگی کی تاریخ منتخب کریں۔"
        : "Please select the payment date.";
      setShowOptional(true);
    }
    if (parsedAmountPaisa <= 0) {
      nextErrors.amount = isUrdu
        ? "براہ کرم Rs 0 سے زیادہ درست رقم درج کریں۔"
        : "Please enter a valid payment amount greater than Rs 0.";
    }
    const partyRequired =
      purpose === "customer_freight" ||
      purpose === "truck_hire_payment" ||
      purpose === "commission_receipt";
    if (partyRequired && !partyId) {
      nextErrors.party =
        purpose === "truck_hire_payment"
          ? isUrdu
            ? "براہ کرم مالکِ گاڑی منتخب کریں۔"
            : "Please select the truck owner (Malik)."
          : isUrdu
            ? "براہ کرم پارٹی منتخب کریں۔"
            : "Please select a party for this entry.";
    }
    const tripRequired =
      purpose === "driver_advance" ||
      purpose === "driver_advance_return" ||
      purpose === "commission_receipt";
    if (tripRequired && !tripId) {
      nextErrors.trip = isUrdu
        ? "براہ کرم متعلقہ گاڑی کا ٹرپ منتخب کریں۔"
        : "Please select the linked truck trip for this purpose.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }
    setFieldErrors({});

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
      <Card className="border-emerald-300 bg-emerald-50/70">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-6 w-6" />
            <CardTitle className="text-xl">
              {p.direction === "receipt"
                ? f.paymentForm.confirmedReceipt
                : f.paymentForm.confirmedPayment}
              :{" "}
              <span dir="ltr" className="inline-block font-mono">
                {p.receipt_number}
              </span>
            </CardTitle>
          </div>
          <CardDescription className="text-emerald-950">
            {formatDateKarachi(p.payment_date)} ·{" "}
            <strong className="tabular-nums">{formatPkr(p.amount_paisa)}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {p.purpose === "customer_freight" && (
            <p className="text-sm text-emerald-950">
              {f.paymentForm.allocatedLabel}:{" "}
              <strong className="tabular-nums">{formatPkr(confirmedPayment.allocated_paisa)}</strong>{" "}
              · {f.paymentForm.unallocatedLabel}:{" "}
              <strong className="tabular-nums">
                {formatPkr(confirmedPayment.unallocated_paisa)}
              </strong>
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={`/payments/${p.id}/print`}>
                <Printer className="h-4 w-4" />
                {f.paymentForm.printRasidBtn}
              </Link>
            </Button>
            {p.party_id && (
              <Button asChild variant="outline" size="lg">
                <Link href={`/khata/${p.party_id}`}>{f.paymentForm.openKhataBtn}</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="lg">
              <Link href="/cashbook">{f.paymentForm.viewCashbookBtn}</Link>
            </Button>
            <Button type="button" variant="secondary" size="lg" onClick={resetForAnother}>
              <PlusCircle className="h-4 w-4" />
              {f.paymentForm.recordAnotherBtn}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const visiblePurposes = direction === "receipt" ? RECEIPT_PURPOSES : PAYOUT_PURPOSES;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {status === "error" && errorMessage && (
        <div className="flex flex-col gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{errorMessage}</span>
          <Button type="submit" size="sm" variant="destructive">
            <RefreshCw className="h-3.5 w-3.5" />
            {f.common.retrySave}
          </Button>
        </div>
      )}

      {/* Step 1: Giant Unmistakable Cash In / Cash Out Selector */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => switchCashFlow("receipt")}
          className={cn(
            "flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all",
            direction === "receipt"
              ? "border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm ring-2 ring-emerald-500/20"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              direction === "receipt"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-500"
            )}
          >
            <ArrowDownLeft className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold">
              {isUrdu ? "پیسے آئے (وصولی)" : "Cash In (Received)"}
            </p>
            <p className="text-xs opacity-75">
              {isUrdu ? "پارٹی سے کرایہ یا کمیشن" : "Freight receipt or commission"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchCashFlow("payout")}
          className={cn(
            "flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all",
            direction === "payout"
              ? "border-rose-600 bg-rose-50 text-rose-950 shadow-sm ring-2 ring-rose-500/20"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              direction === "payout" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-500"
            )}
          >
            <ArrowUpRight className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold">
              {isUrdu ? "پیسے دیے (ادائیگی)" : "Cash Out (Paid)"}
            </p>
            <p className="text-xs opacity-75">
              {isUrdu ? "مالکِ گاڑی، ڈرائیور یا خرچ" : "Truck owner, driver or expense"}
            </p>
          </div>
        </button>
      </div>

      <Card>
        <CardContent className="space-y-5 pt-5">
          {/* Simple Purpose Pills */}
          <div className="space-y-2">
            <Label>{f.paymentForm.purposeLabel}</Label>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {visiblePurposes.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePurposeChange(key)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all",
                    purpose === key
                      ? direction === "receipt"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-rose-600 bg-rose-50 text-rose-900"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {purposeLabels[key]}
                </button>
              ))}
            </div>
          </div>

          {/* Core 3 Fields: Party + Amount + Cash/Bank */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="party">
                {purpose === "truck_hire_payment"
                  ? f.paymentForm.malikLabel
                  : purpose === "driver_advance" || purpose === "driver_advance_return"
                    ? f.paymentForm.driverLinkLabel
                    : f.paymentForm.partyLabel}
              </Label>
              <PartyCombobox
                id="party"
                parties={parties}
                value={partyId}
                showType
                allowClear
                invalid={Boolean(fieldErrors.party)}
                required={
                  purpose === "customer_freight" ||
                  purpose === "truck_hire_payment" ||
                  purpose === "commission_receipt"
                }
                placeholder={f.paymentForm.partyPlaceholder}
                onChange={(id) => {
                  setPartyId(id);
                  setManualSplit(false);
                  setAllocInputs({});
                  if (fieldErrors.party) setFieldErrors((p) => ({ ...p, party: undefined }));
                }}
              />
              <FieldError message={fieldErrors.party} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amount">{f.common.amountPkr} *</Label>
              <Input
                id="amount"
                type="text"
                dir="ltr"
                inputMode="decimal"
                placeholder="30000"
                className={`tabular-nums h-11 text-lg font-extrabold ${
                  direction === "receipt" ? "text-emerald-700" : "text-rose-700"
                } ${fieldErrorClass(fieldErrors.amount)}`}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (fieldErrors.amount) setFieldErrors((p) => ({ ...p, amount: undefined }));
                }}
              />
              <FieldError message={fieldErrors.amount} />
            </div>
          </div>

          {/* Payment Method Tap Pills */}
          <div className="space-y-1.5">
            <Label>{f.paymentForm.methodLabel}</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: "cash", label: f.paymentForm.methodCash },
                  { id: "bank_transfer", label: f.paymentForm.methodBank },
                  { id: "digital", label: f.paymentForm.methodDigital },
                  { id: "cheque", label: f.paymentForm.methodCheque },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                    method === m.id
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Show Trip Picker directly when purpose needs a trip */}
          {tripNeeded && (
            <div className="space-y-1.5">
              <Label htmlFor="trip">{f.paymentForm.tripLabel}</Label>
              <Select
                id="trip"
                value={tripId}
                className={fieldErrorClass(fieldErrors.trip)}
                onChange={(e) => {
                  setTripId(e.target.value);
                  if (fieldErrors.trip) setFieldErrors((p) => ({ ...p, trip: undefined }));
                }}
              >
                <option value="">{f.paymentForm.tripNone}</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.trip_number} · {t.truck_number} ({t.arrangement}) · {t.route_origin} →{" "}
                    {t.route_destination}
                  </option>
                ))}
              </Select>
              <FieldError message={fieldErrors.trip} />
            </div>
          )}

          {/* Collapsible Optional Fields */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              aria-expanded={showOptional}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              <ChevronDown
                className={cn("h-4 w-4 transition-transform", showOptional && "rotate-180")}
              />
              {showOptional
                ? isUrdu
                  ? "اختیاری تفصیلات چھپائیں"
                  : "Hide optional details"
                : isUrdu
                  ? "+ تاریخ، بینک ریفرنس یا نوٹ (اختیاری)"
                  : "+ Date, Bank Ref #, Trip or Notes (Optional)"}
            </button>

            {showOptional && (
              <div className="mt-4 grid gap-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="paymentDate">{f.common.dateKarachi} *</Label>
                  <Input
                    id="paymentDate"
                    type="date"
                    dir="ltr"
                    className={fieldErrorClass(fieldErrors.paymentDate)}
                    value={paymentDate}
                    onChange={(e) => {
                      setPaymentDate(e.target.value);
                      if (fieldErrors.paymentDate) {
                        setFieldErrors((p) => ({ ...p, paymentDate: undefined }));
                      }
                    }}
                  />
                  <FieldError message={fieldErrors.paymentDate} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="referenceNo">{f.paymentForm.refNo}</Label>
                  <Input
                    id="referenceNo"
                    dir="ltr"
                    placeholder="HBL-TXN-99421"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                  />
                </div>

                {!tripNeeded && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="trip">{f.paymentForm.tripLabel}</Label>
                    <Select id="trip" value={tripId} onChange={(e) => setTripId(e.target.value)}>
                      <option value="">{f.paymentForm.tripNone}</option>
                      {trips.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.trip_number} · {t.truck_number} ({t.arrangement}) · {t.route_origin} →{" "}
                          {t.route_destination}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="notes">{f.common.notes}</Label>
                  <Textarea
                    id="notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Auto-Applied Bilty Summary (with optional manual split override) */}
      {purpose === "customer_freight" && partyId && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
            <div>
              <CardTitle className="text-sm">
                {isUrdu ? "بلٹیوں میں خودکار جمع" : "Auto-Applied to Unpaid Bilties"}
              </CardTitle>
              <CardDescription className="text-xs">
                {manualSplit
                  ? f.paymentForm.allocDesc
                  : isUrdu
                    ? "پیسے خودکار طور پر سب سے پرانی بقایا بلٹی میں جمع ہوں گے۔"
                    : "Automatically applied to oldest unpaid bilties first — no manual math needed."}
              </CardDescription>
            </div>
            {partyOpenBilties.length > 0 && (
              <div className="flex items-center gap-2">
                {manualSplit ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={autoAllocateOldestFirst}
                  >
                    {f.paymentForm.autoFillBtn}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setManualSplit(true)}
                  >
                    {isUrdu ? "خود تقسیم کریں" : "Edit Split Manually"}
                  </Button>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {partyOpenBilties.length === 0 ? (
              <p className="text-sm text-muted-foreground">{f.paymentForm.noOpenBilties}</p>
            ) : !manualSplit ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950">
                {parsedAmountPaisa > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {isUrdu ? "بلٹیوں میں جمع:" : "Applied to bilties:"}{" "}
                      <strong className="tabular-nums">{formatPkr(allocatedTotalPaisa)}</strong>
                      {unallocatedPaisa > 0 && (
                        <>
                          {" "}
                          · {isUrdu ? "پارٹی کھاتے میں ایڈوانس:" : "Kept on account:"}{" "}
                          <strong className="tabular-nums">{formatPkr(unallocatedPaisa)}</strong>
                        </>
                      )}
                    </span>
                    <span className="text-emerald-700">
                      {partyOpenBilties.length} {isUrdu ? "بقایا بلٹیاں" : "unpaid bilties"}
                    </span>
                  </div>
                ) : (
                  <span>
                    {isUrdu
                      ? `اس پارٹی کی ${partyOpenBilties.length} بقایا بلٹیاں موجود ہیں۔ اوپر رقم لکھیں، خودکار تقسیم ہو جائے گی۔`
                      : `This party has ${partyOpenBilties.length} unpaid bilty(s). Enter the amount above to auto-apply.`}
                  </span>
                )}
              </div>
            ) : (
              <>
                <div className="divide-y rounded-md border">
                  {partyOpenBilties.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold">
                          <span dir="ltr" className="inline-block font-mono">
                            {b.bilty_number}
                          </span>{" "}
                          <span className="font-normal text-muted-foreground">
                            ({b.origin} → {b.destination})
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateKarachi(b.booking_date)} ·{" "}
                          <span className="tabular-nums">{formatPkr(b.agreed_freight_paisa)}</span>{" "}
                          ·{" "}
                          <strong className="tabular-nums text-amber-700">
                            {formatPkr(b.balance_due_paisa)}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="text"
                          dir="ltr"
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
                          {f.common.fullDue}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-4 py-2.5 text-sm">
                  <span>
                    {f.paymentForm.allocatedLabel}:{" "}
                    <strong className="tabular-nums">{formatPkr(allocatedTotalPaisa)}</strong>
                  </span>
                  <span>
                    {f.paymentForm.unallocatedLabel}:{" "}
                    <strong className="tabular-nums text-primary">
                      {formatPkr(unallocatedPaisa)}
                    </strong>
                  </span>
                  {allocatedTotalPaisa > parsedAmountPaisa && (
                    <span className="font-semibold text-destructive">
                      {f.paymentForm.exceedsWarning}
                    </span>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button asChild variant="outline" size="lg" type="button">
          <Link href="/payments">{f.common.cancel}</Link>
        </Button>
        <Button
          type="submit"
          size="lg"
          className={cn(
            "min-w-[200px]",
            direction === "payout" && "bg-rose-600 text-white hover:bg-rose-700"
          )}
          disabled={status === "saving"}
        >
          {status === "saving" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {f.paymentForm.submittingBtn}
            </>
          ) : (
            <>
              <Banknote className="h-4 w-4" />
              {direction === "receipt"
                ? isUrdu
                  ? "وصولی محفوظ کریں"
                  : "Save Cash In"
                : isUrdu
                  ? "ادائیگی محفوظ کریں"
                  : "Save Cash Out"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
