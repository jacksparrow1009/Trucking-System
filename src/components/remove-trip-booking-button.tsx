"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  const [removing, setRemoving] = useState(false);

  async function handleRemove() {
    const ok = window.confirm(
      `Remove ${biltyNumber} from this trip? It will return to "Booked (At Adda)" so you can assign it to another gaari.`
    );
    if (!ok) return;

    setRemoving(true);
    try {
      const res = await fetch("/api/trips/remove-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: tripId, booking_id: bookingId }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error ?? "Could not remove bilty from trip");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error while updating trip manifest.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="text-muted-foreground hover:text-destructive"
      onClick={handleRemove}
      disabled={removing}
    >
      {removing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlink className="h-3.5 w-3.5" />}
      Move Off Truck
    </Button>
  );
}
