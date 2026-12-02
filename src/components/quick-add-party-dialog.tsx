"use client";

import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Party, PartyType } from "@/lib/types";

interface QuickAddPartyDialogProps {
  defaultType?: PartyType;
  triggerLabel?: string;
  onPartyCreated: (party: Party) => void;
}

export function QuickAddPartyDialog({
  defaultType = "customer",
  triggerLabel = "+ Quick Add Party",
  onPartyCreated,
}: QuickAddPartyDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [partyType, setPartyType] = useState<PartyType>(defaultType);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          party_type: partyType,
          phone,
          city,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to add party");
        return;
      }
      onPartyCreated(json.party);
      setName("");
      setPhone("");
      setCity("");
      setOpen(false);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <UserPlus className="h-3.5 w-3.5" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Quick Add Party</DialogTitle>
          <DialogDescription>
            Add a sender, receiver, customer, truck owner, or driver without leaving this screen.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="qp-name">Party Name *</Label>
            <Input
              id="qp-name"
              required
              autoFocus
              placeholder="e.g. Al-Falah Trading Co."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qp-type">Type</Label>
              <Select
                id="qp-type"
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
              <Label htmlFor="qp-phone">Phone</Label>
              <Input
                id="qp-phone"
                placeholder="0300-1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qp-city">City</Label>
            <Input
              id="qp-city"
              placeholder="e.g. Karachi, Multan, Lahore"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Party"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
