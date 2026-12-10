"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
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

export function CancelBiltyDialog({
  bookingId,
  biltyNumber,
}: {
  bookingId: string;
  biltyNumber: string;
}) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);

  async function handleCancel(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (reason.trim().length < 3) {
      setReasonError(
        isUrdu
          ? "براہ کرم منسوخی کی واضح وجہ درج کریں (کم از کم 3 حروف)۔"
          : "Please enter a clear cancellation reason (at least 3 characters)."
      );
      return;
    }
    setReasonError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/bilties/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to cancel bilty");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error while cancelling bilty.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip content={`Cancel ${biltyNumber} (owner only, keeps audit history)`}>
        <DialogTrigger asChild>
          <Button variant="ghost" className="text-destructive hover:text-destructive">
            <Ban className="h-4 w-4" />
            {f.paymentForm.cancelBiltyBtn}
          </Button>
        </DialogTrigger>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {f.paymentForm.cancelBiltyTitle} {biltyNumber}
          </DialogTitle>
          <DialogDescription>{f.paymentForm.cancelBiltyDesc}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCancel} noValidate className="space-y-4">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">{f.paymentForm.cancelReason}</Label>
            <Textarea
              id="cancel-reason"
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
              {f.paymentForm.keepActiveBtn}
            </Button>
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : f.paymentForm.confirmCancelBtn}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
