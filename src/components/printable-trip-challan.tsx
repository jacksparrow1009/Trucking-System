"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import type { OrganizationLabels } from "@/lib/labels";

export interface ChallanStopItem {
  stopOrder: number;
  stopCity: string;
  biltyNumber: string;
  senderName: string;
  receiverName: string;
  receiverPhone: string | null;
  packageCount: number;
  weightKg: number | null;
  goodsDescription: string;
  agreedFreightPaisa: number;
  deliveryStatus: string;
}

export interface PrintableTripChallanData {
  organizationName: string;
  addaLocation: string;
  organizationAddress: string | null;
  organizationPhone: string | null;
  tripId: string;
  tripNumber: string;
  tripDate: string;
  arrangement: string;
  truckNumber: string;
  driverName: string;
  driverPhone: string | null;
  truckOwnerName: string | null;
  routeOrigin: string;
  routeDestination: string;
  agreedHirePaisa: number;
  hirePaidPaisa: number;
  hireDuePaisa: number;
  commissionPaisa: number;
  notes: string | null;
  stops: ChallanStopItem[];
  labels: OrganizationLabels;
}

export function PrintableTripChallan({ data }: { data: PrintableTripChallanData }) {
  const [showRates, setShowRates] = useState(true);
  const [showUrdu, setShowUrdu] = useState(true);

  const totalPackages = data.stops.reduce((s, x) => s + x.packageCount, 0);
  const totalWeight = data.stops.reduce((s, x) => s + (x.weightKg ?? 0), 0);
  const totalFreight = data.stops.reduce((s, x) => s + x.agreedFreightPaisa, 0);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href={`/trips/${data.tripId}`}>
              <ArrowLeft className="h-4 w-4" /> Back to Trip
            </Link>
          </Button>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
            <input
              type="checkbox"
              className="accent-emerald-700"
              checked={showRates}
              onChange={(e) => setShowRates(e.target.checked)}
            />
            Show Freight &amp; Hire Amounts (uncheck for Driver Road Copy)
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
            <input
              type="checkbox"
              className="accent-emerald-700"
              checked={showUrdu}
              onChange={(e) => setShowUrdu(e.target.checked)}
            />
            Urdu sub-labels (اردو)
          </label>
        </div>

        <Button type="button" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print / Save PDF Challan
        </Button>
      </div>

      <div className="mx-auto max-w-4xl rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-950 shadow-sm print:max-w-none print:rounded-none print:border print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-2xl font-extrabold uppercase tracking-wide">{data.organizationName}</h1>
            <p className="text-xs font-medium text-slate-700">{data.addaLocation}</p>
            {data.organizationAddress && (
              <p className="text-xs text-slate-600">{data.organizationAddress}</p>
            )}
            {data.organizationPhone && (
              <p className="text-xs font-semibold">Ph: {data.organizationPhone}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Trip Challan / Loading Manifest {showUrdu && <span>/ چالان گاڑی</span>}
            </p>
            <p className="font-mono text-2xl font-extrabold">{data.tripNumber}</p>
            <p className="text-xs">
              Date: <strong>{formatDateKarachi(data.tripDate)}</strong>
            </p>
          </div>
        </div>

        {/* Gaari & Driver Info */}
        <div className="mt-4 grid grid-cols-2 gap-3 border border-slate-400 p-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-600">
              {data.labels.gaariNumber} {showUrdu && "/ گاڑی نمبر"}
            </p>
            <p className="font-mono text-base font-extrabold">{data.truckNumber}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-600">
              Driver {showUrdu && "/ ڈرائیور"}
            </p>
            <p className="font-bold">{data.driverName}</p>
            {data.driverPhone && <p className="text-xs">{data.driverPhone}</p>}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-600">
              Route {showUrdu && "/ روٹ"}
            </p>
            <p className="font-bold">
              {data.routeOrigin} → {data.routeDestination}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-600">Arrangement / Malik</p>
            <p className="font-bold capitalize">{data.arrangement} Gaari</p>
            {data.truckOwnerName && <p className="text-xs">{data.truckOwnerName}</p>}
          </div>
        </div>

        {/* Manifest Table */}
        <table className="mt-4 w-full border-collapse border border-slate-500 text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-500 px-2 py-2 text-center">Stop</th>
              <th className="border border-slate-500 px-2 py-2 text-left">
                {data.labels.biltyNumber}
              </th>
              <th className="border border-slate-500 px-2 py-2 text-left">Sender / Receiver</th>
              <th className="border border-slate-500 px-2 py-2 text-left">Goods (Maal)</th>
              <th className="border border-slate-500 px-2 py-2 text-right">Pkgs</th>
              <th className="border border-slate-500 px-2 py-2 text-right">Wt (kg)</th>
              {showRates && (
                <th className="border border-slate-500 px-2 py-2 text-right">Freight</th>
              )}
              <th className="border border-slate-500 px-2 py-2 text-center">Receiver Sign</th>
            </tr>
          </thead>
          <tbody>
            {data.stops.map((s) => (
              <tr key={s.biltyNumber}>
                <td className="border border-slate-500 px-2 py-2.5 text-center font-bold">
                  #{s.stopOrder}
                  <div className="text-[10px] font-normal">{s.stopCity}</div>
                </td>
                <td className="border border-slate-500 px-2 py-2.5 font-mono font-bold">
                  {s.biltyNumber}
                </td>
                <td className="border border-slate-500 px-2 py-2.5">
                  <div className="font-semibold">To: {s.receiverName}</div>
                  {s.receiverPhone && <div className="text-[11px]">Ph: {s.receiverPhone}</div>}
                  <div className="text-[11px] text-slate-600">From: {s.senderName}</div>
                </td>
                <td className="border border-slate-500 px-2 py-2.5">{s.goodsDescription}</td>
                <td className="tabular-nums border border-slate-500 px-2 py-2.5 text-right font-semibold">
                  {s.packageCount}
                </td>
                <td className="tabular-nums border border-slate-500 px-2 py-2.5 text-right">
                  {s.weightKg ?? "—"}
                </td>
                {showRates && (
                  <td className="tabular-nums border border-slate-500 px-2 py-2.5 text-right font-semibold">
                    {formatPkr(s.agreedFreightPaisa)}
                  </td>
                )}
                <td className="border border-slate-500 px-2 py-2.5 text-center text-[10px] text-slate-500">
                  {s.deliveryStatus === "delivered" ? "DELIVERED" : ""}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold">
              <td colSpan={4} className="border border-slate-500 px-2 py-2 text-right">
                Totals ({data.stops.length} {data.stops.length === 1 ? "Bilty" : "Bilties"}):
              </td>
              <td className="tabular-nums border border-slate-500 px-2 py-2 text-right">
                {totalPackages}
              </td>
              <td className="tabular-nums border border-slate-500 px-2 py-2 text-right">
                {totalWeight > 0 ? totalWeight : "—"}
              </td>
              {showRates && (
                <td className="tabular-nums border border-slate-500 px-2 py-2 text-right">
                  {formatPkr(totalFreight)}
                </td>
              )}
              <td className="border border-slate-500 px-2 py-2" />
            </tr>
          </tfoot>
        </table>

        {showRates && data.arrangement === "hired" && (
          <div className="tabular-nums mt-4 grid grid-cols-3 gap-3 rounded border border-slate-400 p-3 text-xs">
            <div>
              <span className="text-slate-600">Agreed Truck Hire:</span>{" "}
              <strong className="block text-sm">{formatPkr(data.agreedHirePaisa)}</strong>
            </div>
            <div>
              <span className="text-slate-600">Hire Paid (Advance):</span>{" "}
              <strong className="block text-sm">{formatPkr(data.hirePaidPaisa)}</strong>
            </div>
            <div>
              <span className="text-slate-600">Hire Balance Due:</span>{" "}
              <strong className="block text-sm">{formatPkr(data.hireDuePaisa)}</strong>
            </div>
          </div>
        )}

        {data.notes && (
          <p className="mt-3 text-xs text-slate-700">
            <strong>Instructions:</strong> {data.notes}
          </p>
        )}

        <div className="mt-8 grid grid-cols-3 gap-6 pt-6 text-center text-xs">
          <div className="border-t border-slate-700 pt-1">Dispatch Munshi</div>
          <div className="border-t border-slate-700 pt-1">Driver Signature</div>
          <div className="border-t border-slate-700 pt-1">Destination Adda / Receiver</div>
        </div>
      </div>
    </div>
  );
}
