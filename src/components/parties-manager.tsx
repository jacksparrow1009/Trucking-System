"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Loader2, Pencil, Search, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, fieldErrorClass } from "@/components/ui/field-error";
import { Tooltip } from "@/components/ui/tooltip";
import { useI18n } from "@/components/i18n-provider";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import type { Party, PartyType } from "@/lib/types";

export function PartiesManager({ initialParties }: { initialParties: Party[] }) {
  const router = useRouter();
  const { isUrdu, f } = useI18n();
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [serverMatches, setServerMatches] = useState<Party[] | null>(null);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 500);
  const [filterType, setFilterType] = useState<string>("");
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

    if (!filterType && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
      setIsSearchingDb(false);
      return;
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (filterType) params.set("type", filterType);

    const queryKey = params.toString();
    if (queryKey === lastFetchedKeyRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/parties?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { parties?: Party[] };
        if (Array.isArray(data.parties)) {
          lastFetchedKeyRef.current = queryKey;
          hasQueriedDbRef.current = true;
          setServerMatches(data.parties);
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
  }, [debouncedSearch, filterType]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [partyType, setPartyType] = useState<PartyType>("customer");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setName("");
    setPartyType("customer");
    setPhone("");
    setCity("");
    setAddress("");
    setNotes("");
    setError(null);
    setNameError(null);
  }

  function startEdit(p: Party) {
    setEditingId(p.id);
    setName(p.name);
    setPartyType(p.party_type);
    setPhone(p.phone ?? "");
    setCity(p.city ?? "");
    setAddress(p.address ?? "");
    setNotes(p.notes ?? "");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setNameError(
        isUrdu
          ? "براہ کرم پارٹی کا نام درج کریں (کم از کم 2 حروف)۔"
          : "Please enter the party name (at least 2 characters)."
      );
      return;
    }
    setNameError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/parties", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name,
          party_type: partyType,
          phone,
          city,
          address,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to save party");
        return;
      }

      if (editingId) {
        setParties((prev) => prev.map((p) => (p.id === editingId ? json.party : p)));
      } else {
        setParties((prev) =>
          [...prev, json.party].sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      resetForm();
      router.refresh();
    } catch {
      setError("Network error while saving party.");
    } finally {
      setSaving(false);
    }
  }

  const typeLabels: Record<PartyType, string> = {
    customer: f.quickParty.typeCustomer,
    truck_owner: f.quickParty.typeTruckOwner,
    driver: f.quickParty.typeDriver,
    both: f.quickParty.typeBoth,
  };

  const filtered = useMemo(() => {
    const map = new Map<string, Party>();
    if (serverMatches) {
      for (const p of serverMatches) map.set(p.id, p);
    }
    for (const p of parties) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((p) => {
        if (filterType && p.party_type !== filterType) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.city ?? "").toLowerCase().includes(q) ||
          (p.phone ?? "").toLowerCase().includes(q) ||
          (p.address ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [parties, serverMatches, search, filterType]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? f.directoriesForm.editPartyTitle : f.directoriesForm.addPartyTitle}
          </CardTitle>
          <CardDescription>{f.directoriesForm.partyDesc}</CardDescription>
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
                <Label htmlFor="p-name">{f.directoriesForm.partyName}</Label>
                <Input
                  id="p-name"
                  placeholder={f.quickParty.namePlaceholder}
                  className={fieldErrorClass(nameError)}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                />
                <FieldError message={nameError} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-type">{f.directoriesForm.partyType}</Label>
                <Select
                  id="p-type"
                  value={partyType}
                  onChange={(e) => setPartyType(e.target.value as PartyType)}
                >
                  <option value="customer">{f.quickParty.typeCustomer}</option>
                  <option value="truck_owner">{f.quickParty.typeTruckOwner}</option>
                  <option value="driver">{f.quickParty.typeDriver}</option>
                  <option value="both">{f.quickParty.typeBoth}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-phone">{f.directoriesForm.phoneWhatsApp}</Label>
                <Input
                  id="p-phone"
                  dir="ltr"
                  placeholder="0300-5551100"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-city">{f.common.city}</Label>
                <Input
                  id="p-city"
                  placeholder={f.quickParty.cityPlaceholder}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-addr">{f.directoriesForm.addressShop}</Label>
                <Input
                  id="p-addr"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {editingId ? f.directoriesForm.updatePartyBtn : f.directoriesForm.addPartyBtn}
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
              {f.directoriesForm.partiesListTitle} ({filtered.length})
            </CardTitle>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative sm:w-64">
              {isSearchingDb ? (
                <Loader2 className="pointer-events-none absolute start-3 top-3 h-4 w-4 animate-spin text-emerald-600" />
              ) : (
                <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              )}
              <Input
                placeholder={f.directoriesForm.searchParties}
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
            <Select
              className="w-44"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">{f.directoriesForm.allTypes}</option>
              <option value="customer">{f.quickParty.typeCustomer}</option>
              <option value="truck_owner">{f.quickParty.typeTruckOwner}</option>
              <option value="driver">{f.quickParty.typeDriver}</option>
              <option value="both">{f.quickParty.typeBoth}</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">—</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.partyName}</th>
                    <th className="px-4 py-3 text-left">{f.directoriesForm.partyType}</th>
                    <th className="px-4 py-3 text-left">{f.common.city}</th>
                    <th className="px-4 py-3 text-left">{f.common.phone}</th>
                    <th className="px-4 py-3 text-right">{f.directoriesForm.khataBtn}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => (
                    <tr key={p.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-semibold">{p.name}</td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">{typeLabels[p.party_type]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div>{p.city ?? "—"}</div>
                        {p.address && (
                          <div className="text-xs text-muted-foreground">{p.address}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <span dir="ltr" className="inline-block">
                          {p.phone ?? "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="flex justify-end gap-1.5">
                          <Tooltip content={`Open khata statement for ${p.name}`}>
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/khata/${p.id}`}>
                                <BookOpen className="h-3.5 w-3.5" />
                                {f.directoriesForm.khataBtn}
                              </Link>
                            </Button>
                          </Tooltip>
                          <Tooltip content={`Edit ${p.name}`}>
                            <Button size="sm" variant="ghost" onClick={() => startEdit(p)}>
                              <Pencil className="h-3.5 w-3.5" />
                              {f.directoriesForm.editBtn}
                            </Button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
