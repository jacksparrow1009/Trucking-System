"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Loader2, Pencil, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Party, PartyType } from "@/lib/types";

export function PartiesManager({ initialParties }: { initialParties: Party[] }) {
  const router = useRouter();
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [partyType, setPartyType] = useState<PartyType>("customer");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setName("");
    setPartyType("customer");
    setPhone("");
    setCity("");
    setAddress("");
    setNotes("");
    setError(null);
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

  const filtered = parties.filter((p) => {
    if (filterType && p.party_type !== filterType) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.city ?? "").toLowerCase().includes(q) ||
      (p.phone ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editingId ? "Edit Party Details" : "Add New Party"}</CardTitle>
          <CardDescription>
            Keep sender, receiver, account customer, truck owner (Malik), and driver contacts up to
            date for quick booking and WhatsApp reminders.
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
                <Label htmlFor="p-name">Party Name *</Label>
                <Input
                  id="p-name"
                  required
                  placeholder="e.g. Al-Falah Trading Co."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-type">Party Type</Label>
                <Select
                  id="p-type"
                  value={partyType}
                  onChange={(e) => setPartyType(e.target.value as PartyType)}
                >
                  <option value="customer">Customer / Party</option>
                  <option value="truck_owner">Truck Owner (Malik)</option>
                  <option value="driver">Driver</option>
                  <option value="both">Customer &amp; Truck Owner</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-phone">Phone / WhatsApp</Label>
                <Input
                  id="p-phone"
                  placeholder="0300-5551100"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-city">City</Label>
                <Input
                  id="p-city"
                  placeholder="Karachi / Multan / Lahore"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-addr">Address / Adda / Shop (optional)</Label>
                <Input
                  id="p-addr"
                  placeholder="e.g. Shop 12, Bolton Market, Karachi"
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
                {editingId ? "Update Party" : "Add Party"}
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
            <CardTitle>Parties Directory ({filtered.length})</CardTitle>
            <CardDescription>Customers, Truck Owners (Maliks), and Drivers</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Search name, city, or phone..."
              className="sm:w-56"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              className="w-40"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="customer">Customer</option>
              <option value="truck_owner">Truck Owner</option>
              <option value="driver">Driver</option>
              <option value="both">Both</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No matching parties.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">City &amp; Address</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-semibold">{p.name}</td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="capitalize">
                          {p.party_type.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div>{p.city ?? "—"}</div>
                        {p.address && (
                          <div className="text-xs text-muted-foreground">{p.address}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{p.phone ?? "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/khata/${p.id}`}>
                              <BookOpen className="h-3.5 w-3.5" />
                              Khata
                            </Link>
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => startEdit(p)}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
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
