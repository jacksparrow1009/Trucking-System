"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  FieldError,
  fieldErrorClass,
  tryParsePkr,
  type FieldErrors,
} from "@/components/ui/field-error";
import { useI18n } from "@/components/i18n-provider";
import { todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { ExpenseCategory, ExpenseFundingSource, PaymentMethod } from "@/lib/types";

export function TripExpenseForm({ tripId }: { tripId: string }) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [expenseDate, setExpenseDate] = useState(todayKarachiDate());
  const [category, setCategory] = useState<ExpenseCategory>("diesel");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [fundingSource, setFundingSource] = useState<ExpenseFundingSource>("driver_advance");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<"expenseDate" | "amount" | "description">
  >({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: FieldErrors<"expenseDate" | "amount" | "description"> = {};
    if (!expenseDate) {
      nextErrors.expenseDate = isUrdu
        ? "براہ کرم خرچ کی تاریخ منتخب کریں۔"
        : "Please select the expense date.";
    }
    const parsedAmt = tryParsePkr(amount);
    if (!parsedAmt.ok || parsedAmt.paisa <= 0) {
      nextErrors.amount = isUrdu
        ? "براہ کرم Rs 0 سے زیادہ درست رقم درج کریں۔"
        : "Please enter an expense amount greater than Rs 0.";
    }
    if (description.trim().length < 2) {
      nextErrors.description = isUrdu
        ? "براہ کرم خرچ کی تفصیل درج کریں (کم از کم 2 حروف)۔"
        : "Please enter a brief description of the expense (at least 2 characters).";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const res = await fetch("/api/trips/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          trip_id: tripId,
          expense_date: expenseDate,
          category,
          description,
          amount_paisa: amount,
          funding_source: fundingSource,
          method,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to add trip expense");
        return;
      }
      setDescription("");
      setAmount("");
      setIdempotencyKey(generateIdempotencyKey());
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <p className="text-sm font-semibold">{f.tripExpenseForm.title}</p>
      <p className="text-xs text-muted-foreground">{f.tripExpenseForm.helper}</p>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label>{f.tripExpenseForm.date}</Label>
          <Input
            type="date"
            dir="ltr"
            className={fieldErrorClass(fieldErrors.expenseDate)}
            value={expenseDate}
            onChange={(e) => {
              setExpenseDate(e.target.value);
              if (fieldErrors.expenseDate) setFieldErrors((p) => ({ ...p, expenseDate: undefined }));
            }}
          />
          <FieldError message={fieldErrors.expenseDate} />
        </div>
        <div className="space-y-1">
          <Label>{f.tripExpenseForm.category}</Label>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            <option value="diesel">{f.tripExpenseForm.catDiesel}</option>
            <option value="toll">{f.tripExpenseForm.catToll}</option>
            <option value="driver_bhatta">{f.tripExpenseForm.catBhatta}</option>
            <option value="repair">{f.tripExpenseForm.catRepair}</option>
            <option value="loading_unloading">{f.tripExpenseForm.catLoading}</option>
            <option value="police_challan">{f.tripExpenseForm.catChallan}</option>
            <option value="other">{f.tripExpenseForm.catOther}</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>{f.common.amountPkr} *</Label>
          <Input
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder="12000"
            className={`tabular-nums font-semibold ${fieldErrorClass(fieldErrors.amount)}`}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              if (fieldErrors.amount) setFieldErrors((p) => ({ ...p, amount: undefined }));
            }}
          />
          <FieldError message={fieldErrors.amount} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>{f.tripExpenseForm.description}</Label>
          <Input
            placeholder={f.tripExpenseForm.descPlaceholder}
            className={fieldErrorClass(fieldErrors.description)}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (fieldErrors.description) setFieldErrors((p) => ({ ...p, description: undefined }));
            }}
          />
          <FieldError message={fieldErrors.description} />
        </div>
        <div className="space-y-1">
          <Label>{f.tripExpenseForm.fundedFrom}</Label>
          <Select
            value={fundingSource}
            onChange={(e) => setFundingSource(e.target.value as ExpenseFundingSource)}
          >
            <option value="driver_advance">{f.tripExpenseForm.fromAdvance}</option>
            <option value="office_direct">{f.tripExpenseForm.fromOrgDirect}</option>
          </Select>
        </div>
        {fundingSource === "office_direct" && (
          <div className="space-y-1">
            <Label>{f.tripExpenseForm.payMethod}</Label>
            <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              <option value="cash">{f.paymentForm.methodCash}</option>
              <option value="bank_transfer">{f.paymentForm.methodBank}</option>
              <option value="digital">{f.paymentForm.methodDigital}</option>
            </Select>
          </div>
        )}
      </div>
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        {f.tripExpenseForm.addBtn}
      </Button>
    </form>
  );
}
