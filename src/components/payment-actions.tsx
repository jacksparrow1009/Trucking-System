"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Split } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, fieldErrorClass } from "@/components/ui/field-error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useI18n } from "@/components/i18n-provider";
import { formatPkr, paisaToInputString, parsePkrToPaisa } from "@/lib/format";

export interface OpenBiltyOption {
  id: string;
  bilty_number: string;
  destination: string;
  agreed_freight_paisa: number;
  balance_due_paisa: number;
}

export function AllocateReceiptDialog({
  paymentId,
  receiptNumber,
  unallocatedPaisa,
  openBilties,
}: {
  paymentId: string;
  receiptNumber: string;
  unallocatedPaisa: number;
  openBilties: OpenBiltyOption[];
}) {
  const router = useRouter();
  const { f } = useI18n();
  const [open, setOpen] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let totalPlannedPaisa = 0;
  for (const val of Object.values(amounts)) {
    if (!val.trim()) continue;
    try {
      const p = parsePkrToPaisa(val);
      if (p > 0) totalPlannedPaisa += p;
    } catch {
      // handled on submit
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const allocations: Array<{ booking_id: string; amount_paisa: string }> = [];
    for (const [bookingId, val] of Object.entries(amounts)) {
      if (!val.trim()) continue;
      let paisa = 0;
      try {
        paisa = parsePkrToPaisa(val);
      } catch {
        setError("Enter valid numeric PKR amounts.");
        return;
      }
      if (paisa > 0) {
        allocations.push({ booking_id: bookingId, amount_paisa: val.trim() });
      }
    }

    if (allocations.length === 0) {
      setError("Enter at least one allocation amount.");
      return;
    }
    if (totalPlannedPaisa > unallocatedPaisa) {
      setError("Planned allocation exceeds the remaining unallocated receipt balance.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/payments/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_id: paymentId, allocations }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to allocate receipt");
        return;
      }
      setOpen(false);
      setAmounts({});
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip content="Apply unallocated on-account receipt balance to unpaid bilties">
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">
            <Split className="h-3.5 w-3.5" />
            {f.paymentForm.allocateBtn} (<span className="tabular-nums">{formatPkr(unallocatedPaisa)}</span>)
          </Button>
        </DialogTrigger>
      </Tooltip>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {f.paymentForm.allocateTitle} {receiptNumber}
          </DialogTitle>
          <DialogDescription>
            Remaining unallocated balance:{" "}
            <strong className="tabular-nums text-foreground">{formatPkr(unallocatedPaisa)}</strong>.
            The original receipt stays intact and will not be double-counted.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          {openBilties.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This party currently has no unpaid or partially paid bilties.
            </p>
          ) : (
            <div className="max-h-64 divide-y overflow-y-auto rounded border">
              {openBilties.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                  <div>
                    <p className="font-semibold">{b.bilty_number}</p>
                    <p className="text-xs text-muted-foreground">
                      To {b.destination} · Balance Due:{" "}
                      <span className="tabular-nums font-semibold text-amber-700">
                        {formatPkr(b.balance_due_paisa)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="PKR"
                      className="tabular-nums h-9 w-28 text-right"
                      value={amounts[b.id] ?? ""}
                      onChange={(e) => setAmounts((prev) => ({ ...prev, [b.id]: e.target.value }))}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const remaining = Math.max(0, unallocatedPaisa - totalPlannedPaisa);
                        const current = amounts[b.id] ? parsePkrToPaisa(amounts[b.id]) : 0;
                        const fill = Math.min(b.balance_due_paisa, remaining + current);
                        setAmounts((prev) => ({ ...prev, [b.id]: paisaToInputString(fill) }));
                      }}
                    >
                      {f.common.fill}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Allocating now:</span>
            <span
              className={`tabular-nums font-bold ${
                totalPlannedPaisa > unallocatedPaisa ? "text-destructive" : "text-primary"
              }`}
            >
              {formatPkr(totalPlannedPaisa)} / {formatPkr(unallocatedPaisa)}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {f.common.cancel}
            </Button>
            <Button
              type="submit"
              disabled={saving || openBilties.length === 0 || totalPlannedPaisa <= 0}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : f.paymentForm.confirmAllocBtn}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReversePaymentDialog({
  paymentId,
  receiptNumber,
  amountPaisa,
}: {
  paymentId: string;
  receiptNumber: string;
  amountPaisa: number;
}) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);

  async function handleReverse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (reason.trim().length < 3) {
      setReasonError(
        isUrdu
          ? "براہ کرم ریورسل کی واضح وجہ درج کریں (کم از کم 3 حروف)۔"
          : "Please enter a clear reversal reason (at least 3 characters)."
      );
      return;
    }
    setReasonError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/payments/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_id: paymentId, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not reverse entry");
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    } catch {
      setError("Network error while reversing entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip content="Owner-only: post a linked reversing entry (original record stays immutable)">
        <DialogTrigger asChild>
          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
            <RotateCcw className="h-3.5 w-3.5" />
            {f.paymentForm.reverseBtn}
          </Button>
        </DialogTrigger>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {f.paymentForm.reverseTitle} {receiptNumber}
          </DialogTitle>
          <DialogDescription>
            {f.paymentForm.reverseDesc} (<span className="tabular-nums">{formatPkr(amountPaisa)}</span>)
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleReverse} noValidate className="space-y-4">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor={`rev-reason-${paymentId}`}>{f.paymentForm.reverseReason}</Label>
            <Textarea
              id={`rev-reason-${paymentId}`}
              className={fieldErrorClass(reasonError)}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
            />
            <FieldError message={reasonError} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {f.common.cancel}
            </Button>
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : f.paymentForm.postReversalBtn}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
