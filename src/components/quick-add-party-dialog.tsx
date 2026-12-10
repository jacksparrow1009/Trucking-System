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
import { FieldError, fieldErrorClass } from "@/components/ui/field-error";
import { useI18n } from "@/components/i18n-provider";
import type { Party, PartyType } from "@/lib/types";

interface QuickAddPartyDialogProps {
  defaultType?: PartyType;
  triggerLabel?: string;
  onPartyCreated: (party: Party) => void;
}

export function QuickAddPartyDialog({
  defaultType = "customer",
  triggerLabel,
  onPartyCreated,
}: QuickAddPartyDialogProps) {
  const { isUrdu, f } = useI18n();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [partyType, setPartyType] = useState<PartyType>(defaultType);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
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
          {triggerLabel ?? f.quickParty.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{f.quickParty.title}</DialogTitle>
          <DialogDescription>{f.quickParty.desc}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} noValidate className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="qp-name">{f.quickParty.nameLabel}</Label>
            <Input
              id="qp-name"
              autoFocus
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qp-type">{f.quickParty.typeLabel}</Label>
              <Select
                id="qp-type"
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
              <Label htmlFor="qp-phone">{f.common.phone}</Label>
              <Input
                id="qp-phone"
                dir="ltr"
                placeholder="0300-1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qp-city">{f.common.city}</Label>
            <Input
              id="qp-city"
              placeholder={f.quickParty.cityPlaceholder}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {f.common.cancel}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : f.quickParty.saveBtn}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
