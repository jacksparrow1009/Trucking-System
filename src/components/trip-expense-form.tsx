"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { ExpenseCategory, ExpenseFundingSource, PaymentMethod } from "@/lib/types";

export function TripExpenseForm({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [expenseDate, setExpenseDate] = useState(todayKarachiDate());
  const [category, setCategory] = useState<ExpenseCategory>("diesel");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [fundingSource, setFundingSource] = useState<ExpenseFundingSource>("driver_advance");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <p className="text-sm font-semibold">Record Owned-Gaari Trip Expense</p>
      <p className="text-xs text-muted-foreground">
        Choosing &ldquo;From Driver Advance&rdquo; reduces the driver&apos;s outstanding advance
        without taking cash out of the drawer a second time.
      </p>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label>Date</Label>
          <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            <option value="diesel">Diesel / Fuel</option>
            <option value="toll">Toll / Motorway</option>
            <option value="driver_bhatta">Driver Bhatta / Food</option>
            <option value="repair">Repair / Tyre</option>
            <option value="loading_unloading">Loading / Unloading</option>
            <option value="police_challan">Challan / Barrier</option>
            <option value="other">Other</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Amount (PKR) *</Label>
          <Input
            type="text"
            inputMode="decimal"
            required
            placeholder="e.g. 12000"
            className="tabular-nums font-semibold"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Description / Receipt Note *</Label>
          <Input
            required
            placeholder="e.g. PSO Moro 45L Diesel slip #442"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Funded From</Label>
          <Select
            value={fundingSource}
            onChange={(e) => setFundingSource(e.target.value as ExpenseFundingSource)}
          >
            <option value="driver_advance">From Driver Advance (Settles Advance)</option>
            <option value="office_direct">Paid Directly by Office</option>
          </Select>
        </div>
        {fundingSource === "office_direct" && (
          <div className="space-y-1">
            <Label>Office Payment Method</Label>
            <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              <option value="cash">Cash (Drawer)</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="digital">JazzCash / EasyPaisa</option>
            </Select>
          </div>
        )}
      </div>
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Add Trip Expense
      </Button>
    </form>
  );
}
