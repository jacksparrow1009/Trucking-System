"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, PlusCircle, Truck as TruckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrangementBadge } from "@/components/status-badges";
import { QuickAddPartyDialog } from "@/components/quick-add-party-dialog";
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
  const [trucks, setTrucks] = useState<Truck[]>(initialTrucks);
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [search, setSearch] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [regNo, setRegNo] = useState("");
  const [ownershipType, setOwnershipType] = useState<TripArrangement>("hired");
  const [ownerPartyId, setOwnerPartyId] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const partyById = new Map(parties.map((p) => [p.id, p]));

  function resetForm() {
    setEditingId(null);
    setRegNo("");
    setOwnershipType("hired");
    setOwnerPartyId("");
    setVehicleType("");
    setDriverName("");
    setDriverPhone("");
    setError(null);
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

  const filtered = trucks.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const ownerName = t.owner_party_id ? partyById.get(t.owner_party_id)?.name.toLowerCase() ?? "" : "";
    return (
      t.registration_no.toLowerCase().includes(q) ||
      (t.default_driver_name ?? "").toLowerCase().includes(q) ||
      (t.vehicle_type ?? "").toLowerCase().includes(q) ||
      ownerName.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editingId ? `Edit Saved ${gaariLabel}` : `Register a ${gaariLabel}`}</CardTitle>
          <CardDescription>
            Saved gaaris auto-fill driver, arrangement, and truck owner (Malik) when dispatching.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="t-reg">{gaariLabel} *</Label>
                <Input
                  id="t-reg"
                  required
                  placeholder="e.g. TKR-842"
                  className="font-mono uppercase"
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-own">Default Arrangement</Label>
                <Select
                  id="t-own"
                  value={ownershipType}
                  onChange={(e) => setOwnershipType(e.target.value as TripArrangement)}
                >
                  <option value="hired">Hired Truck</option>
                  <option value="owned">Owned Truck</option>
                  <option value="commission">Commission Truck</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-vtype">Vehicle Type (optional)</Label>
                <Input
                  id="t-vtype"
                  placeholder="e.g. 10-Wheeler, Bedford, 22-Wheeler"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="t-owner">Truck Owner (Malik)</Label>
                  <QuickAddPartyDialog
                    defaultType="truck_owner"
                    triggerLabel="+ Malik"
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
                  <option value="">None / Owned by Organization</option>
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-dname">Default Driver Name</Label>
                <Input
                  id="t-dname"
                  placeholder="e.g. Ustad Akram"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-dphone">Default Driver Phone</Label>
                <Input
                  id="t-dphone"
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
                {editingId ? "Update Gaari" : "Save Gaari"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Saved Gaaris ({filtered.length})</CardTitle>
            <CardDescription>Own fleet and frequently hired adda trucks</CardDescription>
          </div>
          <Input
            placeholder="Search gaari #, driver, or Malik..."
            className="sm:w-64"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <TruckIcon className="h-6 w-6 opacity-50" />
              No saved gaaris yet. Register your own or regular hired trucks above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">{gaariLabel}</th>
                    <th className="px-4 py-3">Arrangement</th>
                    <th className="px-4 py-3">Vehicle Type</th>
                    <th className="px-4 py-3">Truck Owner (Malik)</th>
                    <th className="px-4 py-3">Default Driver</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((t) => {
                    const owner = t.owner_party_id ? partyById.get(t.owner_party_id) : null;
                    return (
                      <tr key={t.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono font-bold">{t.registration_no}</td>
                        <td className="px-4 py-3">
                          <ArrangementBadge arrangement={t.ownership_type} />
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{t.vehicle_type ?? "—"}</td>
                        <td className="px-4 py-3">{owner?.name ?? "—"}</td>
                        <td className="px-4 py-3">
                          <div>{t.default_driver_name ?? "—"}</div>
                          {t.default_driver_phone && (
                            <div className="text-xs text-muted-foreground">
                              {t.default_driver_phone}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button size="sm" variant="outline" onClick={() => startEdit(t)}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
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
