import Link from "next/link";
import { Check, MapPin, PackageCheck, Truck, XCircle } from "lucide-react";
import { formatDateKarachi } from "@/lib/format";
import type { Locale } from "@/lib/i18n/translations";
import type { DeliveryStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ShipmentLifecycleStepperProps {
  deliveryStatus: DeliveryStatus;
  bookingDate: string;
  origin: string;
  destination: string;
  tripNumber?: string | null;
  tripId?: string | null;
  truckNumber?: string | null;
  deliveredAt?: string | null;
  locale?: Locale;
}

export function ShipmentLifecycleStepper({
  deliveryStatus,
  bookingDate,
  origin,
  destination,
  tripNumber,
  tripId,
  truckNumber,
  deliveredAt,
  locale = "en",
}: ShipmentLifecycleStepperProps) {
  const isUrdu = locale === "ur";

  if (deliveryStatus === "cancelled") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm text-red-900">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700">
          <XCircle className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold">
            {isUrdu ? "یہ بلٹی منسوخ کر دی گئی ہے" : "Shipment Cancelled"}
          </p>
          <p className="text-xs text-red-800/80">
            {isUrdu
              ? "ریکارڈ تاریخ کے لیے محفوظ ہے مگر پارٹی کھاتے میں شامل نہیں۔"
              : "Retained in audit history and excluded from Party Khata receivable."}
          </p>
        </div>
      </div>
    );
  }

  const stage =
    deliveryStatus === "delivered"
      ? 4
      : deliveryStatus === "in_transit"
        ? 3
        : tripNumber
          ? 2
          : 1;

  const steps = [
    {
      num: 1,
      title: isUrdu ? "اڈے پر بک" : "Booked at Adda",
      sub: `${origin} · ${formatDateKarachi(bookingDate)}`,
      icon: PackageCheck,
    },
    {
      num: 2,
      title: isUrdu ? "گاڑی پر لوڈ" : "Assigned to Truck",
      sub: truckNumber
        ? `${truckNumber}${tripNumber ? ` (${tripNumber})` : ""}`
        : isUrdu
          ? "گاڑی کی منتظر"
          : "Waiting at adda",
      href: tripId ? `/trips/${tripId}` : undefined,
      icon: Truck,
    },
    {
      num: 3,
      title: isUrdu ? "راستے میں" : "In Transit",
      sub: `${origin} → ${destination}`,
      icon: MapPin,
    },
    {
      num: 4,
      title: isUrdu ? "ڈلیور مکمل" : "Delivered (POD)",
      sub: deliveredAt
        ? formatDateKarachi(deliveredAt.slice(0, 10))
        : isUrdu
          ? "وصولی کی تصدیق باقی"
          : `Pending at ${destination}`,
      icon: Check,
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="grid gap-3 sm:grid-cols-4">
        {steps.map((step, idx) => {
          const isCompleted = stage > step.num || (step.num === 4 && stage === 4);
          const isCurrent = stage === step.num && stage < 4;
          const Icon = step.icon;

          return (
            <div key={step.num} className="relative flex items-start gap-3">
              {/* Connector line on desktop */}
              {idx < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute left-9 top-4 hidden h-0.5 w-[calc(100%-2.25rem)] sm:block",
                    stage > step.num ? "bg-emerald-500" : "bg-slate-200"
                  )}
                />
              )}

              <div
                className={cn(
                  "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                  isCompleted
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : isCurrent
                      ? "border-sky-600 bg-sky-50 text-sky-700 ring-4 ring-sky-100"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </div>

              <div className="min-w-0 pt-0.5">
                <p
                  className={cn(
                    "text-xs font-bold leading-tight",
                    isCompleted
                      ? "text-emerald-800"
                      : isCurrent
                        ? "text-sky-800"
                        : "text-slate-500"
                  )}
                >
                  {step.title}
                </p>
                {step.href ? (
                  <Link
                    href={step.href}
                    dir="ltr"
                    className="mt-0.5 block truncate font-mono text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    {step.sub}
                  </Link>
                ) : (
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{step.sub}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface RouteStopSummary {
  bookingId: string;
  biltyNumber: string;
  stopOrder: number;
  stopCity: string;
  delivered: boolean;
}

export function TripRouteTimeline({
  origin,
  destination,
  stops,
  locale = "en",
}: {
  origin: string;
  destination: string;
  stops: RouteStopSummary[];
  locale?: Locale;
}) {
  const isUrdu = locale === "ur";
  const deliveredCount = stops.filter((s) => s.delivered).length;
  const pct = stops.length > 0 ? Math.round((deliveredCount / stops.length) * 100) : 0;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <span className="route-pill font-semibold">
            {origin} → {destination}
          </span>
          <span className="text-xs text-slate-500">
            {stops.length} {isUrdu ? "اسٹاپس" : stops.length === 1 ? "stop" : "stops"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="tabular-nums font-semibold text-slate-700">
            {deliveredCount}/{stops.length} {isUrdu ? "ڈلیور" : "delivered"}
          </span>
          <span className="tabular-nums rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
            {pct}%
          </span>
        </div>
      </div>

      {/* Progress Track */}
      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-600 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Horizontal Stop Nodes */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
          <span className="h-2 w-2 rounded-full bg-slate-500" />
          {origin}
        </div>
        {stops.map((s) => (
          <div key={s.bookingId} className="flex items-center gap-2">
            <span className="text-slate-300">→</span>
            <a
              href={`#stop-${s.bookingId}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                s.delivered
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100/70"
                  : "border-sky-200 bg-sky-50/80 text-sky-900 hover:bg-sky-100/70"
              )}
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  s.delivered ? "bg-emerald-600" : "status-dot-live bg-sky-500"
                )}
              />
              <span className="font-bold">#{s.stopOrder}</span>
              <span className="font-semibold">{s.stopCity}</span>
              <span dir="ltr" className="font-mono text-[11px] opacity-80">
                ({s.biltyNumber})
              </span>
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
