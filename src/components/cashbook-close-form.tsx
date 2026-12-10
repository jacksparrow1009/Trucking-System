"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, fieldErrorClass } from "@/components/ui/field-error";
import { useI18n } from "@/components/i18n-provider";
import { formatDateKarachi, formatPkr, parsePkrToPaisa } from "@/lib/format";

export function CashbookCloseForm({
  closingDate,
  expectedClosingPaisa,
}: {
  closingDate: string;
  expectedClosingPaisa: number;
}) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [actualCount, setActualCount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countError, setCountError] = useState<string | null>(null);

  let parsedActual: number | null = null;
  if (actualCount.trim()) {
    try {
      parsedActual = parsePkrToPaisa(actualCount);
    } catch {
      parsedActual = null;
    }
  }
  const diff = parsedActual !== null ? parsedActual - expectedClosingPaisa : null;

  async function handleClose(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!actualCount.trim()) {
      setCountError(
        isUrdu
          ? "براہ کرم دراز میں گنی گئی اصل کیش رقم درج کریں۔"
          : "Please enter the actual cash counted in the drawer."
      );
      return;
    }
    if (parsedActual === null || parsedActual < 0) {
      setCountError(
        isUrdu
          ? "براہ کرم درست رقم درج کریں (0 یا اس سے زیادہ)۔"
          : "Please enter a valid non-negative PKR amount."
      );
      return;
    }
    setCountError(null);

    setSaving(true);
    try {
      const res = await fetch("/api/cashbook/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          closing_date: closingDate,
          actual_count_paisa: actualCount.trim(),
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to close cashbook");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while closing cashbook. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleClose} noValidate className="space-y-4">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="actualCount">{f.cashbookForm.actualCountLabel}</Label>
          <Input
            id="actualCount"
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder={f.cashbookForm.actualCountPlaceholder}
            className={`tabular-nums text-base font-bold ${fieldErrorClass(countError)}`}
            value={actualCount}
            onChange={(e) => {
              setActualCount(e.target.value);
              if (countError) setCountError(null);
            }}
          />
          <FieldError message={countError} />
        </div>
        <div className="flex flex-col justify-center rounded-md border bg-muted/30 px-4 py-2">
          <span className="text-xs text-muted-foreground">{f.cashbookForm.differenceLabel}</span>
          {diff === null ? (
            <span className="text-sm text-muted-foreground">{f.cashbookForm.enterCountHint}</span>
          ) : diff === 0 ? (
            <span className="text-lg font-bold text-emerald-700">{f.cashbookForm.exactMatch}</span>
          ) : (
            <span
              className={`text-lg font-bold ${
                diff < 0 ? "text-destructive" : "text-amber-700"
              }`}
            >
              <span className="tabular-nums">{formatPkr(diff, { showSign: true })}</span> (
              {diff < 0 ? f.cashbookForm.shortage : f.cashbookForm.excess})
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="closingNotes">{f.cashbookForm.notesLabel}</Label>
        <Textarea
          id="closingNotes"
          rows={2}
          placeholder={f.cashbookForm.notesPlaceholder}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <Button type="submit" size="lg" disabled={saving}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {f.cashbookForm.closingBtn}
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4" />
            {f.cashbookForm.closeBtn} {formatDateKarachi(closingDate)}
          </>
        )}
      </Button>
    </form>
  );
}
