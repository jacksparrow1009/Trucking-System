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
import {
  FieldError,
  fieldErrorClass,
  focusFirstInvalidField,
  tryParsePkr,
  type FieldErrors,
} from "@/components/ui/field-error";
import { QuickAddPartyDialog } from "@/components/quick-add-party-dialog";
import { PartyCombobox } from "@/components/party-combobox";
import { useI18n } from "@/components/i18n-provider";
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
  const { isUrdu, f } = useI18n();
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
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<
      | "tripDate"
      | "truckNumber"
      | "driverName"
      | "routeOrigin"
      | "truckOwner"
      | "agreedHire"
      | "commissionAmount"
      | "stops"
    >
  >({});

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

    const nextErrors: FieldErrors<
      | "tripDate"
      | "truckNumber"
      | "driverName"
      | "routeOrigin"
      | "truckOwner"
      | "agreedHire"
      | "commissionAmount"
      | "stops"
    > = {};

    if (!tripDate) {
      nextErrors.tripDate = isUrdu
        ? "براہ کرم روانگی کی تاریخ منتخب کریں۔"
        : "Please select the dispatch date.";
    }
    if (truckNumber.trim().length < 2) {
      nextErrors.truckNumber = isUrdu
        ? "براہ کرم گاڑی نمبر درج کریں (مثلاً TKR-842)۔"
        : "Please enter the truck registration number (e.g. TKR-842).";
    }
    if (driverName.trim().length < 2) {
      nextErrors.driverName = isUrdu
        ? "براہ کرم ڈرائیور کا نام درج کریں۔"
        : "Please enter the driver's name (at least 2 characters).";
    }
    if (routeOrigin.trim().length < 2) {
      nextErrors.routeOrigin = isUrdu
        ? "براہ کرم روانگی کا شہر درج کریں۔"
        : "Please enter the route origin city.";
    }
    if (arrangement === "hired") {
      if (!truckOwnerPartyId) {
        nextErrors.truckOwner = isUrdu
          ? "کرایہ کی گاڑی کے لیے مالکِ گاڑی منتخب کرنا ضروری ہے۔"
          : "Please select the truck owner (Malik) for a hired truck.";
      }
      const parsedHire = tryParsePkr(agreedHire);
      if (!parsedHire.ok || parsedHire.paisa <= 0) {
        nextErrors.agreedHire = isUrdu
          ? "براہ کرم مالکِ گاڑی کا طے شدہ کرایہ (Rs 0 سے زیادہ) درج کریں۔"
          : "Please enter the agreed truck hire amount (greater than Rs 0).";
      }
    }
    if (arrangement === "commission") {
      const parsedComm = tryParsePkr(commission);
      if (!parsedComm.ok || parsedComm.paisa <= 0) {
        nextErrors.commissionAmount = isUrdu
          ? "براہ کرم کمیشن کی رقم (Rs 0 سے زیادہ) درج کریں۔"
          : "Please enter a commission amount greater than Rs 0.";
      }
    }
    if (stops.length === 0) {
      nextErrors.stops = isUrdu
        ? "اس گاڑی پر لوڈ کرنے کے لیے کم از کم ایک بلٹی منتخب کریں۔"
        : "Please select at least one unassigned bilty to load onto this truck.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }
    setFieldErrors({});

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
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && (
        <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <Button type="submit" size="sm" variant="destructive">
            <RefreshCw className="h-3.5 w-3.5" />
            {f.tripForm.retryBtn}
          </Button>
        </div>
      )}

      {/* Arrangement & Gaari Details */}
      <Card>
        <CardHeader>
          <CardTitle>{f.tripForm.step1Title}</CardTitle>
          <CardDescription>{f.tripForm.step1Desc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {savedTrucks.length > 0 && (
            <div className="space-y-1.5 rounded-md border bg-muted/20 p-3">
              <Label htmlFor="savedTruck">{f.tripForm.savedTruckLabel}</Label>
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
                <option value="">{f.tripForm.savedTruckManual}</option>
                {savedTrucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.registration_no} ({t.ownership_type})
                    {t.default_driver_name ? ` · ${t.default_driver_name}` : ""}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { id: "hired" as const, title: f.tripForm.hiredTitle, desc: f.tripForm.hiredDesc },
              { id: "owned" as const, title: f.tripForm.ownedTitle, desc: f.tripForm.ownedDesc },
              { id: "commission" as const, title: f.tripForm.commTitle, desc: f.tripForm.commDesc },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setArrangement(opt.id)}
                className={`rounded-lg border p-3 text-start transition-colors ${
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
              <Label htmlFor="tripDate">{f.tripForm.dispatchDate}</Label>
              <Input
                id="tripDate"
                type="date"
                dir="ltr"
                className={fieldErrorClass(fieldErrors.tripDate)}
                value={tripDate}
                onChange={(e) => {
                  setTripDate(e.target.value);
                  if (fieldErrors.tripDate) setFieldErrors((p) => ({ ...p, tripDate: undefined }));
                }}
              />
              <FieldError message={fieldErrors.tripDate} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="truckNumber">
                {isUrdu ? f.tripForm.truckNo : `${labels.gaariNumber} *`}
              </Label>
              <Input
                id="truckNumber"
                dir="ltr"
                placeholder="TKR-842"
                className={`font-mono uppercase ${fieldErrorClass(fieldErrors.truckNumber)}`}
                value={truckNumber}
                onChange={(e) => {
                  setTruckNumber(e.target.value.toUpperCase());
                  if (fieldErrors.truckNumber) setFieldErrors((p) => ({ ...p, truckNumber: undefined }));
                }}
              />
              <FieldError message={fieldErrors.truckNumber} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driverName">{f.tripForm.driverName}</Label>
              <Input
                id="driverName"
                placeholder="Ustad Akram"
                className={fieldErrorClass(fieldErrors.driverName)}
                value={driverName}
                onChange={(e) => {
                  setDriverName(e.target.value);
                  if (fieldErrors.driverName) setFieldErrors((p) => ({ ...p, driverName: undefined }));
                }}
              />
              <FieldError message={fieldErrors.driverName} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driverPhone">{f.tripForm.driverPhone}</Label>
              <Input
                id="driverPhone"
                dir="ltr"
                placeholder="0301-7788990"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="routeOrigin">{f.tripForm.routeOrigin}</Label>
              <Input
                id="routeOrigin"
                className={fieldErrorClass(fieldErrors.routeOrigin)}
                value={routeOrigin}
                onChange={(e) => {
                  setRouteOrigin(e.target.value);
                  if (fieldErrors.routeOrigin) setFieldErrors((p) => ({ ...p, routeOrigin: undefined }));
                }}
              />
              <FieldError message={fieldErrors.routeOrigin} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="routeDestination">{f.tripForm.routeDestination}</Label>
              <Input
                id="routeDestination"
                placeholder="Multan / Lahore"
                value={routeDestination}
                onChange={(e) => setRouteDestination(e.target.value)}
              />
            </div>
          </div>

          {arrangement === "hired" && (
            <div className="grid gap-4 rounded-lg border border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="truckOwner">{f.tripForm.truckOwnerLabel}</Label>
                  <QuickAddPartyDialog
                    defaultType="truck_owner"
                    triggerLabel={f.tripForm.addMalikBtn}
                    onPartyCreated={(p) => {
                      setParties((prev) => [...prev, p]);
                      setTruckOwnerPartyId(p.id);
                      if (fieldErrors.truckOwner) setFieldErrors((e) => ({ ...e, truckOwner: undefined }));
                    }}
                  />
                </div>
                <PartyCombobox
                  id="truckOwner"
                  required
                  invalid={Boolean(fieldErrors.truckOwner)}
                  showType
                  parties={parties}
                  value={truckOwnerPartyId}
                  placeholder={f.tripForm.truckOwnerPlaceholder}
                  onChange={(id) => {
                    setTruckOwnerPartyId(id);
                    if (fieldErrors.truckOwner) setFieldErrors((p) => ({ ...p, truckOwner: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.truckOwner} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agreedHire">{f.tripForm.agreedHire}</Label>
                <Input
                  id="agreedHire"
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder="75000"
                  className={`tabular-nums font-bold ${fieldErrorClass(fieldErrors.agreedHire)}`}
                  value={agreedHire}
                  onChange={(e) => {
                    setAgreedHire(e.target.value);
                    if (fieldErrors.agreedHire) setFieldErrors((p) => ({ ...p, agreedHire: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.agreedHire} />
              </div>
            </div>
          )}

          {arrangement === "owned" && (
            <div className="grid gap-4 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="driverParty">{f.tripForm.driverPartyLabel}</Label>
                <Select
                  id="driverParty"
                  value={driverPartyId}
                  onChange={(e) => setDriverPartyId(e.target.value)}
                >
                  <option value="">{f.tripForm.driverPartyNone}</option>
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="self-center text-xs text-emerald-950">{f.tripForm.ownedHelper}</p>
            </div>
          )}

          {arrangement === "commission" && (
            <div className="grid gap-4 rounded-lg border border-sky-200 bg-sky-50/50 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="commissionAmount">{f.tripForm.commAmount}</Label>
                <Input
                  id="commissionAmount"
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder="5000"
                  className={`tabular-nums font-bold ${fieldErrorClass(fieldErrors.commissionAmount)}`}
                  value={commission}
                  onChange={(e) => {
                    setCommission(e.target.value);
                    if (fieldErrors.commissionAmount) {
                      setFieldErrors((p) => ({ ...p, commissionAmount: undefined }));
                    }
                  }}
                />
                <FieldError message={fieldErrors.commissionAmount} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="commissionPayer">{f.tripForm.commPayer}</Label>
                <PartyCombobox
                  id="commissionPayer"
                  allowClear
                  showType
                  parties={parties}
                  value={commissionPayerId}
                  placeholder={f.tripForm.commPayerPlaceholder}
                  onChange={(id) => setCommissionPayerId(id)}
                />
              </div>
              <p className="text-xs text-sky-950 sm:col-span-2">{f.tripForm.commRule}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="notes">{f.tripForm.dispatchNotes}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Attach Unassigned Bilties */}
      <Card id="stops" className={fieldErrors.stops ? "border-red-400" : ""}>
        <CardHeader>
          <CardTitle>
            {f.tripForm.step2Title} ({selectedCount})
          </CardTitle>
          <CardDescription>{f.tripForm.step2Desc}</CardDescription>
          <FieldError message={fieldErrors.stops} />
        </CardHeader>
        <CardContent>
          {unassignedBookings.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              {f.tripForm.noUnassigned}{" "}
              <Link href="/bilties/new" className="font-semibold text-primary hover:underline">
                {f.tripForm.createFirstBilty}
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
                          <span dir="ltr" className="inline-block font-mono">
                            {b.bilty_number}
                          </span>{" "}
                          · {b.origin} → {b.destination}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateKarachi(b.booking_date)} · {b.payer_name} · {b.package_count}{" "}
                          pkg ({b.goods_description}) ·{" "}
                          <strong className="tabular-nums text-foreground">
                            {formatPkr(b.agreed_freight_paisa)}
                          </strong>
                        </p>
                      </div>
                    </label>

                    {isSelected && (
                      <div className="flex items-center gap-2 ps-7 sm:ps-0">
                        <div>
                          <Label className="text-[11px]">{f.tripForm.stopNo}</Label>
                          <Input
                            type="number"
                            dir="ltr"
                            min="1"
                            className="h-8 w-16"
                            value={cfg.stopOrder}
                            onChange={(e) => updateStop(b.id, "stopOrder", e.target.value)}
                          />
                        </div>
                        <div>
                          <Label className="text-[11px]">{f.tripForm.stopCity}</Label>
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
          <Link href="/trips">{f.common.cancel}</Link>
        </Button>
        <Button type="submit" size="lg" disabled={saving || unassignedBookings.length === 0}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {f.tripForm.submittingBtn}
            </>
          ) : (
            <>
              <TruckIcon className="h-4 w-4" />
              {f.tripForm.submitBtn} ({selectedCount})
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
