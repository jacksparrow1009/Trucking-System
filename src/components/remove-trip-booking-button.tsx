"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useI18n } from "@/components/i18n-provider";

export function RemoveTripBookingButton({
  tripId,
  bookingId,
  biltyNumber,
}: {
  tripId: string;
  bookingId: string;
  biltyNumber: string;
}) {
  const router = useRouter();
  const { isUrdu } = useI18n();
  const [open, setOpen] = useState(false);

  async function handleConfirmRemove(): Promise<string | void> {
    const res = await fetch("/api/trips/remove-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: tripId, booking_id: bookingId }),
    });
    const json = await res.json();
    if (!res.ok) {
      return json.error ?? "Could not remove bilty from trip";
    }
    router.refresh();
  }

  return (
    <>
      <Tooltip
        content={
          isUrdu
            ? "اس بلٹی کو گاڑی سے ہٹا کر دوبارہ اڈے پر واپس کریں"
            : "Unassign this bilty from the truck and return it to Booked (At Adda)"
        }
      >
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-muted-foreground hover:text-destructive"
          onClick={() => setOpen(true)}
        >
          <Unlink className="h-3.5 w-3.5" />
          {isUrdu ? "گاڑی سے اتاریں" : "Move Off Truck"}
        </Button>
      </Tooltip>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={
          isUrdu
            ? `${biltyNumber} کو گاڑی سے ہٹائیں؟`
            : `Remove ${biltyNumber} from this truck?`
        }
        description={
          isUrdu
            ? `یہ بلٹی دوبارہ "بک شدہ (اڈے پر)" حالت میں واپس آ جائے گی تاکہ آپ اسے کسی اور گاڑی پر لوڈ کر سکیں۔`
            : `${biltyNumber} will return to "Booked (At Adda)" so you can assign it to another truck.`
        }
        confirmLabel={isUrdu ? "ہاں، گاڑی سے ہٹائیں" : "Yes, Remove from Truck"}
        onConfirm={handleConfirmRemove}
      />
    </>
  );
}
