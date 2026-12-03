"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Truck as TruckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QuickAddPartyDialog } from "@/components/quick-add-party-dialog";
import { PartyCombobox } from "@/components/party-combobox";
import { formatDateKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { OrganizationLabels } from "@/lib/labels";
import type { Booking, Party, TripArrangement, Truck } from "@/lib/types";

interface NewTripFormProps {
  initialParties: Party[];
  savedTrucks?: Truck[];
  unassignedBookings: Array<Booking & { payer_name: string }>;
  defaultBookingId?: string;
  labels: OrganizationLabels;
}

export function NewTripForm({
  initialParties,
  savedTrucks = [],
  unassignedBookings,
  defaultBookingId,
  labels,
}: NewTripFormProps) {
  const router = useRouter();
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [idempotencyKey] = useState(() => generateIdempotencyKey());

  const [selectedTruckId, setSelectedTruckId] = useState("");
  const [arrangement, setArrangement] = useState<TripArrangement>("hired");
  const [tripDate, setTripDate] = useState(todayKarachiDate());
  const [truckNumber, setTruckNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverPartyId, setDriverPartyId] = useState("");
  const [truckOwnerPartyId, setTruckOwnerPartyId] = useState("");
  const [routeOrigin, setRouteOrigin] = useState("Karachi");
  const [routeDestination, setRouteDestination] = useState("");
  const [agreedHire, setAgreedHire] = useState("");
  const [commission, setCommission] = useState("");
  const [commissionPayerId, setCommissionPayerId] = useState("");
  const [notes, setNotes] = useState("");

  const [selectedMap, setSelectedMap] = useState<
    Record<string, { selected: boolean; stopOrder: number; stopCity: string }>
  >(() => {
    const init: Record<string, { selected: boolean; stopOrder: number; stopCity: string }> = {};
    unassignedBookings.forEach((b, idx) => {
      init[b.id] = {
        selected: defaultBookingId ? b.id === defaultBookingId : false,
        stopOrder: idx + 1,
        stopCity: b.destination,
      };
    });
    return init;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleBooking(bookingId: string) {
    setSelectedMap((prev) => {
      const current = prev[bookingId];
      if (!current) return prev;
      return {
        ...prev,
        [bookingId]: { ...current, selected: !current.selected },
      };
    });
  }

  function updateStop(bookingId: string, field: "stopOrder" | "stopCity", value: string) {
    setSelectedMap((prev) => {
      const current = prev[bookingId];
      if (!current) return prev;
      return {
        ...prev,
        [bookingId]: {
          ...current,
          [field]: field === "stopOrder" ? Math.max(1, Number(value) || 1) : value,
        },
      };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const stops = Object.entries(selectedMap)
      .filter(([, cfg]) => cfg.selected)
      .map(([bookingId, cfg]) => ({
        booking_id: bookingId,
        stop_order: cfg.stopOrder,
        stop_city: cfg.stopCity,
      }))
      .sort((a, b) => a.stop_order - b.stop_order);

    if (stops.length === 0) {
      setError("Select at least one unassigned bilty to load onto this gaari.");
      return;
    }

    const derivedRouteDest =
      routeDestination.trim() ||
      [...new Set(stops.map((s) => s.stop_city.trim()).filter(Boolean))].join(" / ");

    setSaving(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          trip_date: tripDate,
          arrangement,
          truck_id: selectedTruckId || null,
          truck_number: truckNumber,
          driver_name: driverName,
          driver_phone: driverPhone,
          driver_party_id: driverPartyId || null,
          truck_owner_party_id: arrangement === "hired" ? truckOwnerPartyId || null : null,
          route_origin: routeOrigin,
          route_destination: derivedRouteDest,
          agreed_hire_paisa: arrangement === "hired" ? agreedHire || "0" : "0",
          commission_paisa: arrangement === "commission" ? commission || "0" : "0",
          commission_payer_party_id:
            arrangement === "commission" ? commissionPayerId || null : null,
          notes,
          booking_stops: stops,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to dispatch truck");
        return;
      }
      router.push(`/trips/${json.trip.id}`);
      router.refresh();
    } catch {
      setError("Network error while dispatching. Form values kept — please retry.");
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = Object.values(selectedMap).filter((s) => s.selected).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <Button type="submit" size="sm" variant="destructive">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Dispatch
          </Button>
        </div>
      )}

      {/* Arrangement & Gaari Details */}
      <Card>
        <CardHeader>
          <CardTitle>1. Arrangement &amp; {labels.gaariNumber}</CardTitle>
          <CardDescription>
            Choose whether this trip uses an Owned truck, a Hired outside truck, or Commission-only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {savedTrucks.length > 0 && (
            <div className="space-y-1.5 rounded-md border bg-muted/20 p-3">
              <Label htmlFor="savedTruck">Quick-Select Saved Gaari (Auto-Fill)</Label>
              <Select
                id="savedTruck"
                value={selectedTruckId}
                onChange={(e) => {
                  const tid = e.target.value;
                  setSelectedTruckId(tid);
                  const found = savedTrucks.find((t) => t.id === tid);
                  if (found) {
                    setTruckNumber(found.registration_no);
                    setArrangement(found.ownership_type);
                    if (found.default_driver_name) setDriverName(found.default_driver_name);
                    if (found.default_driver_phone) setDriverPhone(found.default_driver_phone);
                    if (found.owner_party_id) setTruckOwnerPartyId(found.owner_party_id);
                  }
                }}
              >
                <option value="">-- Enter manually or pick a saved gaari --</option>
                {savedTrucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.registration_no} ({t.ownership_type})
                    {t.default_driver_name ? ` · Driver: ${t.default_driver_name}` : ""}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                id: "hired" as const,
                title: "Hired Truck",
                desc: "Agree hire with outside Malik; track paid & balance due",
              },
              {
                id: "owned" as const,
                title: "Owned Truck",
                desc: "Company gaari; track driver advances & trip expenses",
              },
              {
                id: "commission" as const,
                title: "Commission Only",
                desc: "Customer pays Malik directly; only commission enters accounts",
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setArrangement(opt.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  arrangement === opt.id
                    ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                    : "hover:bg-muted/40"
                }`}
              >
                <p className="font-semibold text-foreground">{opt.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="tripDate">Dispatch Date (Karachi) *</Label>
              <Input
                id="tripDate"
                type="date"
                required
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="truckNumber">{labels.gaariNumber} *</Label>
              <Input
                id="truckNumber"
                required
                placeholder="e.g. TKR-842"
                className="font-mono uppercase"
                value={truckNumber}
                onChange={(e) => setTruckNumber(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driverName">Driver Name *</Label>
              <Input
                id="driverName"
                required
                placeholder="e.g. Ustad Akram"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driverPhone">Driver Phone</Label>
              <Input
                id="driverPhone"
                placeholder="0301-7788990"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="routeOrigin">Route Origin *</Label>
              <Input
                id="routeOrigin"
                required
                value={routeOrigin}
                onChange={(e) => setRouteOrigin(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="routeDestination">Route Destination(s) *</Label>
              <Input
                id="routeDestination"
                placeholder="e.g. Multan / Lahore"
                value={routeDestination}
                onChange={(e) => setRouteDestination(e.target.value)}
              />
            </div>
          </div>

          {/* Arrangement-specific financial terms */}
          {arrangement === "hired" && (
            <div className="grid gap-4 rounded-lg border border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="truckOwner">Truck Owner (Malik) *</Label>
                  <QuickAddPartyDialog
                    defaultType="truck_owner"
                    triggerLabel="+ Add Malik"
                    onPartyCreated={(p) => {
                      setParties((prev) => [...prev, p]);
                      setTruckOwnerPartyId(p.id);
                    }}
                  />
                </div>
                <PartyCombobox
                  id="truckOwner"
                  required
                  showType
                  parties={parties}
                  value={truckOwnerPartyId}
                  placeholder="Type truck owner (Malik) name..."
                  onChange={(id) => setTruckOwnerPartyId(id)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agreedHire">Agreed Truck Hire (PKR) *</Label>
                <Input
                  id="agreedHire"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="e.g. 75000"
                  className="tabular-nums font-bold"
                  value={agreedHire}
                  onChange={(e) => setAgreedHire(e.target.value)}
                />
              </div>
            </div>
          )}

          {arrangement === "owned" && (
            <div className="grid gap-4 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="driverParty">Driver Party Account (optional)</Label>
                <Select
                  id="driverParty"
                  value={driverPartyId}
                  onChange={(e) => setDriverPartyId(e.target.value)}
                >
                  <option value="">None / Track on Trip</option>
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="self-center text-xs text-emerald-950">
                After dispatching, open the trip to issue driver cash advances, record diesel/toll
                expenses, and settle returned cash without double counting.
              </p>
            </div>
          )}

          {arrangement === "commission" && (
            <div className="grid gap-4 rounded-lg border border-sky-200 bg-sky-50/50 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="commissionAmount">Organization Commission (PKR) *</Label>
                <Input
                  id="commissionAmount"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="e.g. 5000"
                  className="tabular-nums font-bold"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="commissionPayer">Who Owes Commission?</Label>
                <PartyCombobox
                  id="commissionPayer"
                  allowClear
                  showType
                  parties={parties}
                  value={commissionPayerId}
                  placeholder="Type party owing commission..."
                  onChange={(id) => setCommissionPayerId(id)}
                />
              </div>
              <p className="text-xs text-sky-950 sm:col-span-2">
                Commission-only rule: Customer pays the truck owner directly. Attached bilties will
                NOT enter customer freight receivables; only the agreed commission above enters the
                organization&apos;s accounts.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="notes">Dispatch Notes (optional)</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="e.g. Multan unloading first, then Lahore"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Attach Unassigned Bilties with Multiple Delivery Stops */}
      <Card>
        <CardHeader>
          <CardTitle>
            2. Attach {labels.bilties} to This Gaari ({selectedCount} selected)
          </CardTitle>
          <CardDescription>
            Only unassigned bookings are shown — a bilty cannot be placed on two active trips at once.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {unassignedBookings.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No unassigned bilties available.{" "}
              <Link href="/bilties/new" className="font-semibold text-primary hover:underline">
                Create a new bilty first
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y rounded-md border">
              {unassignedBookings.map((b) => {
                const cfg = selectedMap[b.id];
                const isSelected = cfg?.selected ?? false;
                return (
                  <div
                    key={b.id}
                    className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between ${
                      isSelected ? "bg-primary/5" : ""
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-emerald-700"
                        checked={isSelected}
                        onChange={() => toggleBooking(b.id)}
                      />
                      <div>
                        <p className="font-semibold">
                          {b.bilty_number} · {b.origin} → {b.destination}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateKarachi(b.booking_date)} · Payer: {b.payer_name} ·{" "}
                          {b.package_count} pkg ({b.goods_description}) ·{" "}
                          <strong className="tabular-nums text-foreground">
                            {formatPkr(b.agreed_freight_paisa)}
                          </strong>
                        </p>
                      </div>
                    </label>

                    {isSelected && (
                      <div className="flex items-center gap-2 pl-7 sm:pl-0">
                        <div>
                          <Label className="text-[11px]">Stop #</Label>
                          <Input
                            type="number"
                            min="1"
                            className="h-8 w-16"
                            value={cfg.stopOrder}
                            onChange={(e) => updateStop(b.id, "stopOrder", e.target.value)}
                          />
                        </div>
                        <div>
                          <Label className="text-[11px]">Stop City</Label>
                          <Input
                            className="h-8 w-32"
                            value={cfg.stopCity}
                            onChange={(e) => updateStop(b.id, "stopCity", e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button asChild variant="outline" type="button">
          <Link href="/trips">Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={saving || unassignedBookings.length === 0}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Dispatching Gaari...
            </>
          ) : (
            <>
              <TruckIcon className="h-4 w-4" />
              Dispatch Gaari ({selectedCount} {selectedCount === 1 ? labels.bilty : labels.bilties})
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
