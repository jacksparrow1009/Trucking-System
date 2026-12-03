"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CancelBiltyDialog({
  bookingId,
  biltyNumber,
}: {
  bookingId: string;
  biltyNumber: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-destructive hover:text-destructive">
          <Ban className="h-4 w-4" />
          Cancel Bilty
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel {biltyNumber}</DialogTitle>
          <DialogDescription>
            The bilty record stays in organization history marked Cancelled and is removed from customer
            dues. Blocked if delivered or if active payments are allocated.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCancel} className="space-y-4">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Cancellation Reason *</Label>
            <Textarea
              id="cancel-reason"
              required
              minLength={3}
              placeholder="e.g. Party postponed shipment / booked under wrong receiver"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Keep Active
            </Button>
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Cancellation"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
