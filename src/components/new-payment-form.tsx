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
import { generateIdempotencyKey } from "@/lib/utils";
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
      setDirection(PURPOSE_DIRECTION[next]);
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

    const nextErrors: FieldErrors<"paymentDate" | "amount" | "party" | "trip"> = {};
    if (!paymentDate) {
      nextErrors.paymentDate = isUrdu
        ? "براہ کرم ادائیگی کی تاریخ منتخب کریں۔"
        : "Please select the payment date.";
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
      <Card className="border-emerald-300 bg-emerald-50/60">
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
          <CardDescription className="text-emerald-900">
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
            <Button asChild>
              <Link href={`/payments/${p.id}/print`}>
                <Printer className="h-4 w-4" />
                {f.paymentForm.printRasidBtn}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/payments">{f.paymentForm.viewRegisterBtn}</Link>
            </Button>
            {p.party_id && (
              <Button asChild variant="outline">
                <Link href={`/khata/${p.party_id}`}>{f.paymentForm.openKhataBtn}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/cashbook">{f.paymentForm.viewCashbookBtn}</Link>
            </Button>
            <Button type="button" variant="secondary" onClick={resetForAnother}>
              <PlusCircle className="h-4 w-4" />
              {f.paymentForm.recordAnotherBtn}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {status === "error" && errorMessage && (
        <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{errorMessage}</span>
          <Button type="submit" size="sm" variant="destructive">
            <RefreshCw className="h-3.5 w-3.5" />
            {f.common.retrySave}
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{f.paymentForm.detailsTitle}</CardTitle>
          <CardDescription>{f.paymentForm.detailsDesc}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="purpose">{f.paymentForm.purposeLabel}</Label>
            <Select
              id="purpose"
              value={purpose}
              onChange={(e) => handlePurposeChange(e.target.value as PaymentPurpose)}
            >
              {(Object.keys(PURPOSE_DIRECTION) as PaymentPurpose[]).map((key) => (
                <option key={key} value={key}>
                  {purposeLabels[key]}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="direction">{f.paymentForm.flowLabel}</Label>
            <Select
              id="direction"
              value={direction}
              disabled={purpose !== "other"}
              onChange={(e) => setDirection(e.target.value as PaymentDirection)}
            >
              <option value="receipt">{f.paymentForm.flowReceipt}</option>
              <option value="payout">{f.paymentForm.flowPayout}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="method">{f.paymentForm.methodLabel}</Label>
            <Select
              id="method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              <option value="cash">{f.paymentForm.methodCash}</option>
              <option value="bank_transfer">{f.paymentForm.methodBank}</option>
              <option value="cheque">{f.paymentForm.methodCheque}</option>
              <option value="digital">{f.paymentForm.methodDigital}</option>
            </Select>
          </div>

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
                if (fieldErrors.paymentDate) setFieldErrors((p) => ({ ...p, paymentDate: undefined }));
              }}
            />
            <FieldError message={fieldErrors.paymentDate} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="amount">{f.common.amountPkr} *</Label>
            <Input
              id="amount"
              type="text"
              dir="ltr"
              inputMode="decimal"
              placeholder="30000"
              className={`tabular-nums font-bold ${fieldErrorClass(fieldErrors.amount)}`}
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (fieldErrors.amount) setFieldErrors((p) => ({ ...p, amount: undefined }));
              }}
            />
            <FieldError message={fieldErrors.amount} />
          </div>

          <div className="space-y-1.5">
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
                setAllocInputs({});
                if (fieldErrors.party) setFieldErrors((p) => ({ ...p, party: undefined }));
              }}
            />
            <FieldError message={fieldErrors.party} />
          </div>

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

          <div className="space-y-1.5">
            <Label htmlFor="notes">{f.common.notes}</Label>
            <Textarea
              id="notes"
              rows={1}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {purpose === "customer_freight" && partyId && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>{f.paymentForm.allocTitle}</CardTitle>
              <CardDescription>{f.paymentForm.allocDesc}</CardDescription>
            </div>
            {partyOpenBilties.length > 0 && parsedAmountPaisa > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={autoAllocateOldestFirst}>
                {f.paymentForm.autoFillBtn}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {partyOpenBilties.length === 0 ? (
              <p className="text-sm text-muted-foreground">{f.paymentForm.noOpenBilties}</p>
            ) : (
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
                        <span className="tabular-nums">{formatPkr(b.agreed_freight_paisa)}</span> ·{" "}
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
            )}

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
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button asChild variant="outline" type="button">
          <Link href="/payments">{f.common.cancel}</Link>
        </Button>
        <Button type="submit" size="lg" disabled={status === "saving"}>
          {status === "saving" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {f.paymentForm.submittingBtn}
            </>
          ) : (
            <>
              <Banknote className="h-4 w-4" />
              {f.paymentForm.submitBtn}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
