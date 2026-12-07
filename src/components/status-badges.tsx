import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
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
  const isUrdu = locale === "ur";
  switch (status) {
    case "booked":
      return (
        <Tooltip
          content={
            isUrdu
              ? "مال اڈے پر بک ہو چکا ہے، ابھی گاڑی پر لوڈ نہیں ہوا"
              : "Goods booked at adda — waiting to be assigned to a truck"
          }
        >
          <Badge variant="secondary">{s.booked}</Badge>
        </Tooltip>
      );
    case "in_transit":
      return (
        <Tooltip
          content={
            isUrdu
              ? "مال گاڑی پر لوڈ ہو کر منزل کی طرف روانہ ہے"
              : "Loaded on a dispatched truck and currently on the way"
          }
        >
          <Badge variant="info" className="gap-1.5">
            <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-sky-500" />
            {s.inTransit}
          </Badge>
        </Tooltip>
      );
    case "delivered":
      return (
        <Tooltip
          content={
            isUrdu
              ? "مال وصول کنندہ کو پہنچا دیا گیا اور ڈلیوری درج ہو گئی"
              : "Delivery confirmed with receiver details"
          }
        >
          <Badge variant="success" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {s.delivered}
          </Badge>
        </Tooltip>
      );
    case "cancelled":
      return (
        <Tooltip
          content={
            isUrdu
              ? "منسوخ شدہ بلٹی — پارٹی کھاتہ میں شامل نہیں"
              : "Cancelled bilty — excluded from party khata balance"
          }
        >
          <Badge variant="destructive">{s.cancelled}</Badge>
        </Tooltip>
      );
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
  const isUrdu = locale === "ur";
  switch (status) {
    case "paid":
      return (
        <Tooltip
          content={
            isUrdu
              ? "اس بلٹی کا پورا کرایہ وصول ہو چکا ہے"
              : "Full freight amount has been received and allocated"
          }
        >
          <Badge variant="success">{s.paid}</Badge>
        </Tooltip>
      );
    case "partial":
      return (
        <Tooltip
          content={
            isUrdu
              ? "کچھ رقم وصول ہو چکی ہے، بقایا رقم باقی ہے"
              : "Part of the freight is paid — remaining balance still due"
          }
        >
          <Badge variant="warning">{s.partial}</Badge>
        </Tooltip>
      );
    case "unpaid":
      return (
        <Tooltip
          content={
            isUrdu
              ? "اس بلٹی پر ابھی کوئی رقم وصول نہیں ہوئی"
              : "No payment allocated yet — full freight due in Party Khata"
          }
        >
          <Badge variant="destructive">{s.unpaid}</Badge>
        </Tooltip>
      );
    case "commission_direct":
      return (
        <Tooltip
          content={
            isUrdu
              ? "صرف کمیشن ٹرپ — کرایہ براہِ راست مالکِ گاڑی کو ملتا ہے"
              : "Commission-only trip — freight is settled directly with truck owner"
          }
        >
          <Badge variant="outline">{s.commissionDirect}</Badge>
        </Tooltip>
      );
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
  const isUrdu = locale === "ur";
  switch (arrangement) {
    case "owned":
      return (
        <Tooltip
          content={
            isUrdu
              ? "تنظیم کی اپنی گاڑی — ڈرائیور ایڈوانس اور اخراجات ٹریک ہوتے ہیں"
              : "Company-owned truck — tracks driver advances & operating expenses"
          }
        >
          <Badge variant="default">{s.ownedTruck}</Badge>
        </Tooltip>
      );
    case "hired":
      return (
        <Tooltip
          content={
            isUrdu
              ? "کرایہ کی گاڑی — مالکِ گاڑی کا طے شدہ کرایہ الگ کھاتے میں درج ہوتا ہے"
              : "Hired truck — agreed hire tracked separately in Truck Owner Dues"
          }
        >
          <Badge variant="warning">{s.hiredTruck}</Badge>
        </Tooltip>
      );
    case "commission":
      return (
        <Tooltip
          content={
            isUrdu
              ? "صرف کمیشن — تنظیم صرف طے شدہ کمیشن وصول کرتی ہے"
              : "Commission-only arrangement — organization earns agreed commission"
          }
        >
          <Badge variant="info">{s.commissionOnly}</Badge>
        </Tooltip>
      );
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
  const isUrdu = locale === "ur";
  switch (status) {
    case "dispatched":
      return (
        <Tooltip
          content={
            isUrdu
              ? "گاڑی روانہ ہو چکی ہے اور ابھی ڈلیوریز باقی ہیں"
              : "Truck is on the road with pending deliveries"
          }
        >
          <Badge variant="info" className="gap-1.5">
            <span className="status-dot-live h-1.5 w-1.5 rounded-full bg-sky-500" />
            {s.dispatched}
          </Badge>
        </Tooltip>
      );
    case "completed":
      return (
        <Tooltip
          content={
            isUrdu
              ? "اس ٹرپ کی تمام بلٹیاں ڈلیور ہو چکی ہیں"
              : "All bilties on this trip have been delivered"
          }
        >
          <Badge variant="success" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {s.allDelivered}
          </Badge>
        </Tooltip>
      );
    case "cancelled":
      return (
        <Tooltip content={isUrdu ? "منسوخ شدہ ٹرپ" : "Cancelled trip"}>
          <Badge variant="destructive">{s.cancelled}</Badge>
        </Tooltip>
      );
  }
}
