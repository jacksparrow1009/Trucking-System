import { Badge } from "@/components/ui/badge";
import { getDictionary, type Locale } from "@/lib/i18n/translations";
import type { DeliveryStatus, PaymentStatus, TripArrangement, TripStatus } from "@/lib/types";

export function DeliveryStatusBadge({
  status,
  locale = "en",
}: {
  status: DeliveryStatus;
  locale?: Locale;
}) {
  const s = getDictionary(locale).status;
  switch (status) {
    case "booked":
      return <Badge variant="secondary">{s.booked}</Badge>;
    case "in_transit":
      return (
        <Badge variant="info" className="gap-1.5">
          <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-sky-500" />
          {s.inTransit}
        </Badge>
      );
    case "delivered":
      return (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {s.delivered}
        </Badge>
      );
    case "cancelled":
      return <Badge variant="destructive">{s.cancelled}</Badge>;
  }
}

export function PaymentStatusBadge({
  status,
  locale = "en",
}: {
  status: PaymentStatus;
  locale?: Locale;
}) {
  const s = getDictionary(locale).status;
  switch (status) {
    case "paid":
      return <Badge variant="success">{s.paid}</Badge>;
    case "partial":
      return <Badge variant="warning">{s.partial}</Badge>;
    case "unpaid":
      return <Badge variant="destructive">{s.unpaid}</Badge>;
    case "commission_direct":
      return <Badge variant="outline">{s.commissionDirect}</Badge>;
  }
}

export function ArrangementBadge({
  arrangement,
  locale = "en",
}: {
  arrangement: TripArrangement;
  locale?: Locale;
}) {
  const s = getDictionary(locale).status;
  switch (arrangement) {
    case "owned":
      return <Badge variant="default">{s.ownedTruck}</Badge>;
    case "hired":
      return <Badge variant="warning">{s.hiredTruck}</Badge>;
    case "commission":
      return <Badge variant="info">{s.commissionOnly}</Badge>;
  }
}

export function TripStatusBadge({
  status,
  locale = "en",
}: {
  status: TripStatus;
  locale?: Locale;
}) {
  const s = getDictionary(locale).status;
  switch (status) {
    case "dispatched":
      return (
        <Badge variant="info" className="gap-1.5">
          <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-sky-500" />
          {s.dispatched}
        </Badge>
      );
    case "completed":
      return (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {s.allDelivered}
        </Badge>
      );
    case "cancelled":
      return <Badge variant="destructive">{s.cancelled}</Badge>;
  }
}
