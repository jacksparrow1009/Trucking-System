import { Badge } from "@/components/ui/badge";
import type { DeliveryStatus, PaymentStatus, TripArrangement, TripStatus } from "@/lib/types";

export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  switch (status) {
    case "booked":
      return <Badge variant="secondary">Booked (At Adda)</Badge>;
    case "in_transit":
      return <Badge variant="info">In Transit</Badge>;
    case "delivered":
      return <Badge variant="success">Delivered</Badge>;
    case "cancelled":
      return <Badge variant="destructive">Cancelled</Badge>;
  }
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  switch (status) {
    case "paid":
      return <Badge variant="success">Paid</Badge>;
    case "partial":
      return <Badge variant="warning">Partial</Badge>;
    case "unpaid":
      return <Badge variant="destructive">Unpaid</Badge>;
    case "commission_direct":
      return <Badge variant="outline">Direct to Malik (Comm.)</Badge>;
  }
}

export function ArrangementBadge({ arrangement }: { arrangement: TripArrangement }) {
  switch (arrangement) {
    case "owned":
      return <Badge variant="default">Owned Gaari</Badge>;
    case "hired":
      return <Badge variant="warning">Hired Gaari</Badge>;
    case "commission":
      return <Badge variant="info">Commission Only</Badge>;
  }
}

export function TripStatusBadge({ status }: { status: TripStatus }) {
  switch (status) {
    case "dispatched":
      return <Badge variant="info">Dispatched</Badge>;
    case "completed":
      return <Badge variant="success">All Delivered</Badge>;
    case "cancelled":
      return <Badge variant="destructive">Cancelled</Badge>;
  }
}
