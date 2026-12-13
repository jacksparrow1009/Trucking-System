"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, PlusCircle, Search, Truck as TruckIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, fieldErrorClass } from "@/components/ui/field-error";
import { Tooltip } from "@/components/ui/tooltip";
import { ArrangementBadge } from "@/components/status-badges";
import { QuickAddPartyDialog } from "@/components/quick-add-party-dialog";
import { useI18n } from "@/components/i18n-provider";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import type { Party, TripArrangement, Truck } from "@/lib/types";

interface TrucksManagerProps {
  initialTrucks: Truck[];
  initialParties: Party[];
  gaariLabel: string;
}

export function TrucksManager({
  initialTrucks,
  initialParties,
  gaariLabel,
}: TrucksManagerProps) {
  const router = useRouter();
  const { locale, isUrdu, f } = useI18n();
  const [trucks, setTrucks] = useState<Truck[]>(initialTrucks);
  const [serverMatches, setServerMatches] = useState<Truck[] | null>(null);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 500);
  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      setIsSearchingDb(false);
      return;
    }

    if (!shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
      setIsSearchingDb(false);
      return;
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);

    const queryKey = params.toString();
    if (queryKey === lastFetchedKeyRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/trucks?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { trucks?: Truck[] };
        if (Array.isArray(data.trucks)) {
          lastFetchedKeyRef.current = queryKey;
          hasQueriedDbRef.current = true;
          setServerMatches(data.trucks);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep instant local matches
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingDb(false);
        }
      }
    })();

    return () => {
      controller.abort();
      setIsSearchingDb(false);
    };
  }, [debouncedSearch]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [regNo, setRegNo] = useState("");
  const [ownershipType, setOwnershipType] = useState<TripArrangement>("hired");
  const [ownerPartyId, setOwnerPartyId] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regNoError, setRegNoError] = useState<string | null>(null);

  const partyById = useMemo(() => new Map(parties.map((p) => [p.id, p])), [parties]);

  function resetForm() {
    setEditingId(null);
    setRegNo("");
    setOwnershipType("hired");
    setOwnerPartyId("");
    setVehicleType("");
    setDriverName("");
    setDriverPhone("");
    setError(null);
    setRegNoError(null);
  }

  function startEdit(t: Truck) {
    setEditingId(t.id);
    setRegNo(t.registration_no);
    setOwnershipType(t.ownership_type);
    setOwnerPartyId(t.owner_party_id ?? "");
    setVehicleType(t.vehicle_type ?? "");
    setDriverName(t.default_driver_name ?? "");
    setDriverPhone(t.default_driver_phone ?? "");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (regNo.trim().length < 2) {
      setRegNoError(
        isUrdu
          ? "براہ کرم گاڑی کا رجسٹریشن نمبر درج کریں (مثلاً TKR-842)۔"
          : "Please enter the truck registration number (at least 2 characters)."
      );
      return;
    }
    setRegNoError(null);
    setSaving(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        registration_no: regNo,
        ownership_type: ownershipType,
        owner_party_id: ownerPartyId || null,
        vehicle_type: vehicleType,
        default_driver_name: driverName,
        default_driver_phone: driverPhone,
      };
      const res = await fetch("/api/trucks", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to save gaari");
        return;
      }

      if (editingId) {
        setTrucks((prev) => prev.map((t) => (t.id === editingId ? json.truck : t)));
      } else {
        setTrucks((prev) =>
          [...prev, json.truck].sort((a, b) => a.registration_no.localeCompare(b.registration_no))
        );
      }
      resetForm();
      router.refresh();
    } catch {
      setError("Network error while saving gaari.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = useMemo(() => {
    const map = new Map<string, Truck>();
    if (serverMatches) {
      for (const tr of serverMatches) map.set(tr.id, tr);
    }
    for (const tr of trucks) {
      if (!map.has(tr.id)) map.set(tr.id, tr);
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((t) => {
        if (!q) return true;
        const ownerName = t.owner_party_id
          ? partyById.get(t.owner_party_id)?.name.toLowerCase() ?? ""
          : "";
        return (
          t.registration_no.toLowerCase().includes(q) ||
          (t.default_driver_name ?? "").toLowerCase().includes(q) ||
          (t.default_driver_phone ?? "").toLowerCase().includes(q) ||
          (t.vehicle_type ?? "").toLowerCase().includes(q) ||
          ownerName.includes(q)
        );
      })
      .sort((a, b) => a.registration_no.localeCompare(b.registration_no));
  }, [trucks, serverMatches, search, partyById]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? f.directoriesForm.editTruckTitle : f.directoriesForm.registerTruckTitle}
          </CardTitle>
          <CardDescription>{f.directoriesForm.truckDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="t-reg">
                  {isUrdu ? f.directoriesForm.regNoLabel : `${gaariLabel} *`}
                </Label>
                <Input
                  id="t-reg"
                  dir="ltr"
                  placeholder="TKR-842"
                  className={`font-mono uppercase ${fieldErrorClass(regNoError)}`}
                  value={regNo}
                  onChange={(e) => {
                    setRegNo(e.target.value.toUpperCase());
                    if (regNoError) setRegNoError(null);
                  }}
                />
                <FieldError message={regNoError} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-own">{f.directoriesForm.defaultArrangement}</Label>
                <Select
                  id="t-own"
                  value={ownershipType}
                  onChange={(e) => setOwnershipType(e.target.value as TripArrangement)}
                >
                  <option value="hired">{f.tripForm.hiredTitle}</option>
                  <option value="owned">{f.tripForm.ownedTitle}</option>
                  <option value="commission">{f.tripForm.commTitle}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-vtype">{f.directoriesForm.vehicleType}</Label>
                <Input
                  id="t-vtype"
                  placeholder="10-Wheeler / Bedford"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="t-owner">{f.directoriesForm.truckOwner}</Label>
                  <QuickAddPartyDialog
                    defaultType="truck_owner"
                    triggerLabel={f.tripForm.addMalikBtn}
                    onPartyCreated={(p) => {
                      setParties((prev) => [...prev, p]);
                      setOwnerPartyId(p.id);
                    }}
                  />
                </div>
                <Select
                  id="t-owner"
                  value={ownerPartyId}
                  onChange={(e) => setOwnerPartyId(e.target.value)}
                >
                  <option value="">{f.directoriesForm.ownedByOrg}</option>
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-dname">{f.directoriesForm.defaultDriverName}</Label>
                <Input
                  id="t-dname"
                  placeholder="Ustad Akram"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-dphone">{f.directoriesForm.defaultDriverPhone}</Label>
                <Input
                  id="t-dphone"
                  dir="ltr"
                  placeholder="0302-4455667"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusCircle className="h-4 w-4" />
                )}
                {editingId ? f.directoriesForm.updateTruckBtn : f.directoriesForm.saveTruckBtn}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  {f.directoriesForm.cancelEdit}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {f.directoriesForm.savedTrucksTitle} ({filtered.length})
            </CardTitle>
          </div>
          <div className="relative sm:w-64">
            {isSearchingDb ? (
              <Loader2 className="pointer-events-none absolute start-3 top-3 h-4 w-4 animate-spin text-emerald-600" />
            ) : (
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
            )}
            <Input
              placeholder={f.directoriesForm.searchTrucks}
              className="pe-8 ps-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={isUrdu ? "تلاش صاف کریں" : "Clear search"}
                className="absolute end-2 top-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <TruckIcon className="h-6 w-6 opacity-50" />
              —
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.regNoLabel}</th>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.defaultArrangement}</th>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.vehicleType}</th>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.truckOwner}</th>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.defaultDriverName}</th>
                    <th className="px-4 py-3 text-right">{f.directoriesForm.editBtn}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((t) => {
                    const owner = t.owner_party_id ? partyById.get(t.owner_party_id) : null;
                    return (
                      <tr key={t.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3.5">
                          <span dir="ltr" className="truck-plate">
                            {t.registration_no}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <ArrangementBadge arrangement={t.ownership_type} locale={locale} />
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{t.vehicle_type ?? "—"}</td>
                        <td className="px-4 py-3">{owner?.name ?? "—"}</td>
                        <td className="px-4 py-3">
                          <div>{t.default_driver_name ?? "—"}</div>
                          {t.default_driver_phone && (
                            <div dir="ltr" className="inline-block text-xs text-muted-foreground">
                              {t.default_driver_phone}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Tooltip content={isUrdu ? "گاڑی کی تفصیل میں ترمیم کریں" : `Edit details for ${t.registration_no}`}>
                            <Button size="sm" variant="outline" onClick={() => startEdit(t)}>
                              <Pencil className="h-3.5 w-3.5" />
                              {f.directoriesForm.editBtn}
                            </Button>
                          </Tooltip>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
