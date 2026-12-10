"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, fieldErrorClass, type FieldErrors } from "@/components/ui/field-error";
import { useI18n } from "@/components/i18n-provider";

interface ConfirmDeliveryPanelProps {
  bookingId: string;
  biltyNumber: string;
  defaultReceiverName?: string;
}

function defaultKarachiDatetimeLocal(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return fmt.format(now).replace(" ", "T");
}

export function ConfirmDeliveryPanel({
  bookingId,
  biltyNumber,
  defaultReceiverName = "",
}: ConfirmDeliveryPanelProps) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [receiverName, setReceiverName] = useState(defaultReceiverName);
  const [deliveredAtLocal, setDeliveredAtLocal] = useState(defaultKarachiDatetimeLocal);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"receiverName" | "deliveredAt">>({});

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: FieldErrors<"receiverName" | "deliveredAt"> = {};
    if (receiverName.trim().length < 2) {
      nextErrors.receiverName = isUrdu
        ? "براہ کرم مال وصول کرنے والے کا نام درج کریں۔"
        : "Please enter the name of the person who received the goods.";
    }
    if (!deliveredAtLocal.trim()) {
      nextErrors.deliveredAt = isUrdu
        ? "براہ کرم ڈلیوری کی تاریخ اور وقت منتخب کریں۔"
        : "Please select the delivery date and time.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      let receiptPhotoPath: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("booking_id", bookingId);
        fd.append("file", file);
        const uploadRes = await fetch("/api/deliveries/photo", {
          method: "POST",
          body: fd,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok) {
          setError(uploadJson.error ?? "Failed to upload receipt photo");
          return;
        }
        receiptPhotoPath = uploadJson.path;
      }

      const isoDeliveredAt = `${deliveredAtLocal}:00+05:00`;

      const res = await fetch("/api/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          receiver_name: receiverName,
          delivered_at: isoDeliveredAt,
          receipt_photo_path: receiptPhotoPath,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to confirm delivery");
        return;
      }

      setDone(true);
      router.refresh();
    } catch {
      setError("Network error while confirming delivery. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        {f.deliveryForm.confirmedMsg} ({biltyNumber})
      </div>
    );
  }

  return (
    <form onSubmit={handleConfirm} noValidate className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <p className="text-sm font-semibold">
        {f.deliveryForm.title}{" "}
        <span dir="ltr" className="inline-block font-mono">
          {biltyNumber}
        </span>
      </p>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`rec-${bookingId}`}>{f.deliveryForm.receivedBy}</Label>
          <Input
            id={`rec-${bookingId}`}
            placeholder={f.deliveryForm.receivedByPlaceholder}
            className={fieldErrorClass(fieldErrors.receiverName)}
            value={receiverName}
            onChange={(e) => {
              setReceiverName(e.target.value);
              if (fieldErrors.receiverName) setFieldErrors((p) => ({ ...p, receiverName: undefined }));
            }}
          />
          <FieldError message={fieldErrors.receiverName} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`time-${bookingId}`}>{f.deliveryForm.deliveredAt}</Label>
          <Input
            id={`time-${bookingId}`}
            type="datetime-local"
            dir="ltr"
            className={fieldErrorClass(fieldErrors.deliveredAt)}
            value={deliveredAtLocal}
            onChange={(e) => {
              setDeliveredAtLocal(e.target.value);
              if (fieldErrors.deliveredAt) setFieldErrors((p) => ({ ...p, deliveredAt: undefined }));
            }}
          />
          <FieldError message={fieldErrors.deliveredAt} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`photo-${bookingId}`}>{f.deliveryForm.photoLabel}</Label>
        <div className="flex items-center gap-2">
          <Input
            id={`photo-${bookingId}`}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Upload className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`notes-${bookingId}`}>{f.deliveryForm.notesLabel}</Label>
        <Textarea
          id={`notes-${bookingId}`}
          rows={2}
          placeholder={f.deliveryForm.notesPlaceholder}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={saving}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {f.deliveryForm.submittingBtn}
          </>
        ) : (
          f.deliveryForm.submitBtn
        )}
      </Button>
    </form>
  );
}
