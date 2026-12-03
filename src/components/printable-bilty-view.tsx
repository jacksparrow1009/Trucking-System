"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppShareButton } from "@/components/whatsapp-share-button";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { buildBiltyWhatsAppMessage } from "@/lib/whatsapp";
import type { OrganizationLabels } from "@/lib/labels";

export interface PrintableBiltyData {
  organizationName: string;
  addaLocation: string;
  organizationAddress: string | null;
  organizationPhone: string | null;
  bookingId: string;
  biltyNumber: string;
  bookingDate: string;
  origin: string;
  destination: string;
  senderName: string;
  senderPhone: string | null;
  receiverName: string;
  receiverPhone: string | null;
  payerName: string;
  payerRole: string;
  packageCount: number;
  goodsDescription: string;
  weightKg: number | null;
  notes: string | null;
  deliveryStatus: string;
  truckNumber: string | null;
  driverName: string | null;
  agreedFreightPaisa: number;
  allocatedPaisa: number;
  balanceDuePaisa: number;
  isCommissionOnly: boolean;
  labels: OrganizationLabels;
}

function BiltyCopyCard({
  data,
  copyTitle,
  compact,
  showUrdu,
}: {
  data: PrintableBiltyData;
  copyTitle?: string;
  compact: boolean;
  showUrdu: boolean;
}) {
  const { labels } = data;
  return (
    <div
      className={`mx-auto rounded-lg border-2 border-slate-900 bg-white text-slate-950 shadow-sm print:max-w-none print:rounded-none print:border print:shadow-none ${
        compact ? "max-w-xl p-4 text-xs" : "max-w-3xl p-6 text-sm"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className={`${compact ? "text-lg" : "text-2xl"} font-extrabold uppercase tracking-wide`}>
            {data.organizationName}
          </h1>
          <p className="text-xs font-medium text-slate-700">{data.addaLocation}</p>
          {data.organizationAddress && (
            <p className="text-[11px] text-slate-600">{data.organizationAddress}</p>
          )}
          {data.organizationPhone && (
            <p className="text-xs font-semibold">Ph: {data.organizationPhone}</p>
          )}
        </div>
        <div className="text-right">
          {copyTitle && (
            <span className="mb-1 inline-block rounded border border-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              {copyTitle}
            </span>
          )}
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            {labels.biltyNumber} {showUrdu && <span className="ml-1 font-normal">/ بلٹی نمبر</span>}
          </p>
          <p className={`font-mono ${compact ? "text-xl" : "text-2xl"} font-extrabold`}>
            {data.biltyNumber}
          </p>
          <p className="text-xs font-medium">
            Date: <strong>{formatDateKarachi(data.bookingDate)}</strong>
          </p>
        </div>
      </div>

      <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-700">
        {labels.printHeaderNote}
      </p>

      <div className={`mt-3 grid grid-cols-2 gap-3 border border-slate-400 ${compact ? "p-2.5" : "p-3"}`}>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-600">
            {labels.senderLabel} {showUrdu && <span>/ بھیجنے والا</span>}
          </p>
          <p className="font-bold">{data.senderName}</p>
          {data.senderPhone && <p className="text-[11px]">Ph: {data.senderPhone}</p>}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-600">
            {labels.receiverLabel} {showUrdu && <span>/ وصول کرنے والا</span>}
          </p>
          <p className="font-bold">{data.receiverName}</p>
          {data.receiverPhone && <p className="text-[11px]">Ph: {data.receiverPhone}</p>}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-600">
            From → To {showUrdu && <span>/ روٹ</span>}
          </p>
          <p className="font-bold">
            {data.origin} → {data.destination}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-600">
            {labels.gaariNumber} {showUrdu && <span>/ گاڑی نمبر</span>}
          </p>
          <p className="font-mono font-bold">
            {data.truckNumber
              ? `${data.truckNumber}${data.driverName ? ` (${data.driverName})` : ""}`
              : "To be dispatched"}
          </p>
        </div>
      </div>

      <table className="mt-3 w-full border-collapse border border-slate-500">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-500 px-2.5 py-1.5 text-left">
              {labels.packagesLabel} {showUrdu && <span className="block text-[10px] font-normal">نگ / عدد</span>}
            </th>
            <th className="border border-slate-500 px-2.5 py-1.5 text-left">
              {labels.goodsLabel} {showUrdu && <span className="block text-[10px] font-normal">تفصیل مال</span>}
            </th>
            <th className="border border-slate-500 px-2.5 py-1.5 text-right">Weight (kg)</th>
            <th className="border border-slate-500 px-2.5 py-1.5 text-right">
              {labels.freightLabel} {showUrdu && <span className="block text-[10px] font-normal">کرایہ</span>}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`border border-slate-500 px-2.5 ${compact ? "py-2.5" : "py-4"} align-top font-semibold`}>
              {data.packageCount}
            </td>
            <td className={`border border-slate-500 px-2.5 ${compact ? "py-2.5" : "py-4"} align-top`}>
              <p className="font-semibold">{data.goodsDescription}</p>
              {data.notes && <p className="mt-1 text-[11px] text-slate-600">{data.notes}</p>}
            </td>
            <td className={`tabular-nums border border-slate-500 px-2.5 ${compact ? "py-2.5" : "py-4"} text-right align-top`}>
              {data.weightKg ?? "—"}
            </td>
            <td
              className={`tabular-nums border border-slate-500 px-2.5 ${compact ? "py-2.5 text-sm" : "py-4 text-base"} text-right align-top font-extrabold`}
            >
              {formatPkr(data.agreedFreightPaisa)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded border border-slate-400 p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-600">
            {labels.payerLabel} {showUrdu && <span>/ کرایہ ادا کنندہ</span>}
          </p>
          <p className="font-bold">
            {data.payerName} ({data.payerRole})
          </p>
          <p className="mt-1 text-[11px]">
            Delivery: <strong className="uppercase">{data.deliveryStatus.replace("_", " ")}</strong>
          </p>
        </div>
        <div className="rounded border border-slate-400 p-2.5 text-right">
          {data.isCommissionOnly ? (
            <p className="text-xs font-semibold">
              Commission Arrangement — Freight payable directly to truck owner.
            </p>
          ) : (
            <div className="tabular-nums space-y-0.5">
              <div className="flex justify-between">
                <span>Agreed Freight:</span>
                <strong>{formatPkr(data.agreedFreightPaisa)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Received / Paid:</span>
                <span>{formatPkr(data.allocatedPaisa)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-1 font-extrabold">
                <span>Balance Due {showUrdu && "(بقایا)"}:</span>
                <span>{formatPkr(data.balanceDuePaisa)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-3 gap-6 text-center text-[11px] ${compact ? "mt-5 pt-4" : "mt-8 pt-6"}`}>
        <div className="border-t border-slate-700 pt-1">Booking Munshi</div>
        <div className="border-t border-slate-700 pt-1">Driver Signature</div>
        <div className="border-t border-slate-700 pt-1">Receiver Signature</div>
      </div>

      <p className="mt-3 border-t border-slate-300 pt-2 text-center text-[10px] text-slate-600">
        {labels.printFooterNote}
      </p>
    </div>
  );
}

export function PrintableBiltyView({ data }: { data: PrintableBiltyData }) {
  const [layout, setLayout] = useState<"a4" | "a5" | "duplicate">("a4");
  const [showUrdu, setShowUrdu] = useState(true);

  const whatsappText = buildBiltyWhatsAppMessage({
    organizationName: data.organizationName,
    organizationPhone: data.organizationPhone,
    biltyNumber: data.biltyNumber,
    bookingDate: data.bookingDate,
    senderName: data.senderName,
    receiverName: data.receiverName,
    origin: data.origin,
    destination: data.destination,
    packageCount: data.packageCount,
    goodsDescription: data.goodsDescription,
    truckNumber: data.truckNumber,
    driverName: data.driverName,
    agreedFreightPaisa: data.agreedFreightPaisa,
    balanceDuePaisa: data.balanceDuePaisa,
    deliveryStatus: data.deliveryStatus,
    isCommissionOnly: data.isCommissionOnly,
  });

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/bilties/${data.bookingId}`}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Link>
          </Button>
          <div className="flex rounded-md border p-0.5 text-xs">
            {(
              [
                ["a4", "Standard A4"],
                ["a5", "Compact A5"],
                ["duplicate", "2-Copy (Party + Org)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLayout(id)}
                className={`rounded px-2.5 py-1 font-medium ${
                  layout === id ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 pl-1 text-xs font-medium">
            <input
              type="checkbox"
              className="accent-emerald-700"
              checked={showUrdu}
              onChange={(e) => setShowUrdu(e.target.checked)}
            />
            Urdu sub-labels (اردو)
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WhatsAppShareButton
            message={whatsappText}
            phone={data.senderPhone ?? data.receiverPhone}
            label="WhatsApp Bilty"
            size="sm"
          />
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {layout === "duplicate" ? (
        <div className="space-y-5">
          <BiltyCopyCard data={data} copyTitle="Party Copy" compact showUrdu={showUrdu} />
          <div className="mx-auto max-w-xl border-t-2 border-dashed border-slate-400 text-center text-[10px] uppercase tracking-widest text-slate-500">
            Cut Here
          </div>
          <BiltyCopyCard data={data} copyTitle="Organization / Adda Copy" compact showUrdu={showUrdu} />
        </div>
      ) : (
        <BiltyCopyCard data={data} compact={layout === "a5"} showUrdu={showUrdu} />
      )}
    </div>
  );
}
