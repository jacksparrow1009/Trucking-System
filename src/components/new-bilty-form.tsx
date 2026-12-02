"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Printer, RefreshCw, Banknote, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QuickAddPartyDialog } from "@/components/quick-add-party-dialog";
import { formatDateKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { OfficeLabels } from "@/lib/labels";
import type { Booking, Party, PayerRole } from "@/lib/types";

interface NewBiltyFormProps {
  initialParties: Party[];
  labels: OfficeLabels;
}

export function NewBiltyForm({ initialParties, labels }: NewBiltyFormProps) {
  const [parties, setParties] = useState<Party[]>(initialParties);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());

  const [bookingDate, setBookingDate] = useState(todayKarachiDate());
  const [senderPartyId, setSenderPartyId] = useState(initialParties[0]?.id ?? "");
  const [receiverPartyId, setReceiverPartyId] = useState(
    initialParties[1]?.id ?? initialParties[0]?.id ?? ""
  );
  const [payerRole, setPayerRole] = useState<PayerRole>("sender");
  const [otherPayerId, setOtherPayerId] = useState(initialParties[0]?.id ?? "");

  const [origin, setOrigin] = useState("Karachi");
  const [destination, setDestination] = useState("");
  const [goodsDescription, setGoodsDescription] = useState("");
  const [packageCount, setPackageCount] = useState("1");
  const [weightKg, setWeightKg] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [agreedFreight, setAgreedFreight] = useState("");
  const [notes, setNotes] = useState("");

  const [status, setStatus] = useState<"idle" | "saving" | "error" | "confirmed">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [issuedBilty, setIssuedBilty] = useState<Booking | null>(null);

  const effectivePayerId =
    payerRole === "sender"
      ? senderPartyId
      : payerRole === "receiver"
        ? receiverPartyId
        : otherPayerId;

  function handlePartyAdded(party: Party, assignTo?: "sender" | "receiver" | "payer") {
    setParties((prev) => [...prev, party].sort((a, b) => a.name.localeCompare(b.name)));
    if (assignTo === "sender") {
      setSenderPartyId(party.id);
      if (party.phone && !senderPhone) setSenderPhone(party.phone);
    } else if (assignTo === "receiver") {
      setReceiverPartyId(party.id);
      if (party.phone && !receiverPhone) setReceiverPhone(party.phone);
    } else if (assignTo === "payer") {
      setPayerRole("other");
      setOtherPayerId(party.id);
    } else if (!senderPartyId) {
      setSenderPartyId(party.id);
    }
  }

  function resetForNextBilty() {
    setIssuedBilty(null);
    setStatus("idle");
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
    setDestination("");
    setGoodsDescription("");
    setPackageCount("1");
    setWeightKg("");
    setAgreedFreight("");
    setNotes("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!senderPartyId || !receiverPartyId || !effectivePayerId) {
      setStatus("error");
      setErrorMessage("Please select Sender, Receiver, and Freight Payer.");
      return;
    }

    setStatus("saving");
    try {
      const res = await fetch("/api/bilties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          booking_date: bookingDate,
          sender_party_id: senderPartyId,
          receiver_party_id: receiverPartyId,
          payer_role: payerRole,
          payer_party_id: effectivePayerId,
          origin,
          destination,
          goods_description: goodsDescription,
          package_count: Number(packageCount),
          weight_kg: weightKg ? Number(weightKg) : null,
          sender_phone: senderPhone,
          receiver_phone: receiverPhone,
          agreed_freight_paisa: agreedFreight,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        // Keep ALL entered form values AND same idempotencyKey so safe retry works
        setStatus("error");
        setErrorMessage(json.error ?? "Failed to save bilty. Your entries are kept — click Retry.");
        return;
      }

      // Only show bilty as issued AFTER server confirms it!
      setIssuedBilty(json.booking as Booking);
      setStatus("confirmed");
    } catch {
      setStatus("error");
      setErrorMessage(
        "Connection dropped while saving. Your entries are preserved — click Retry Save (will not issue a duplicate bilty)."
      );
    }
  }

  if (status === "confirmed" && issuedBilty) {
    return (
      <Card className="border-emerald-300 bg-emerald-50/60">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-6 w-6" />
            <CardTitle className="text-xl">
              {labels.bilty} Issued: {issuedBilty.bilty_number}
            </CardTitle>
          </div>
          <CardDescription className="text-emerald-900">
            Confirmed by server on {formatDateKarachi(issuedBilty.booking_date)} ·{" "}
            {issuedBilty.origin} → {issuedBilty.destination} ·{" "}
            <strong className="tabular-nums">{formatPkr(issuedBilty.agreed_freight_paisa)}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/bilties/${issuedBilty.id}/print`}>
              <Printer className="h-4 w-4" />
              Print / Save PDF {labels.bilty}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={`/payments/new?booking_id=${issuedBilty.id}&party_id=${issuedBilty.payer_party_id}`}>
              <Banknote className="h-4 w-4" />
              Record Payment
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={`/bilties/${issuedBilty.id}`}>View {labels.bilty} Details</Link>
          </Button>
          <Button type="button" variant="secondary" size="lg" onClick={resetForNextBilty}>
            <PlusCircle className="h-4 w-4" />
            Book Another {labels.bilty}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {status === "error" && errorMessage && (
        <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{errorMessage}</span>
          <Button type="submit" size="sm" variant="destructive" className="shrink-0">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Save
          </Button>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle>1. Parties (Sender, Receiver &amp; Freight Payer)</CardTitle>
            <CardDescription>
              Use Tab to move quickly between fields or add a new party inline.
            </CardDescription>
          </div>
          <QuickAddPartyDialog
            defaultType="customer"
            triggerLabel="+ Quick Add Party"
            onPartyCreated={(p) => handlePartyAdded(p)}
          />
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="sender">{labels.senderLabel} *</Label>
              <QuickAddPartyDialog
                defaultType="customer"
                triggerLabel="+ Add Sender"
                onPartyCreated={(p) => handlePartyAdded(p, "sender")}
              />
            </div>
            <Select
              id="sender"
              required
              value={senderPartyId}
              onChange={(e) => {
                setSenderPartyId(e.target.value);
                const found = parties.find((p) => p.id === e.target.value);
                if (found?.phone) setSenderPhone(found.phone);
              }}
            >
              <option value="">Select sender party...</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.city ? `(${p.city})` : ""}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="receiver">{labels.receiverLabel} *</Label>
              <QuickAddPartyDialog
                defaultType="customer"
                triggerLabel="+ Add Receiver"
                onPartyCreated={(p) => handlePartyAdded(p, "receiver")}
              />
            </div>
            <Select
              id="receiver"
              required
              value={receiverPartyId}
              onChange={(e) => {
                setReceiverPartyId(e.target.value);
                const found = parties.find((p) => p.id === e.target.value);
                if (found?.phone) setReceiverPhone(found.phone);
                if (found?.city && !destination) setDestination(found.city);
              }}
            >
              <option value="">Select receiver party...</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.city ? `(${p.city})` : ""}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="senderPhone">Sender Phone (optional)</Label>
            <Input
              id="senderPhone"
              placeholder="0300-0000000"
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="receiverPhone">Receiver Phone (optional)</Label>
            <Input
              id="receiverPhone"
              placeholder="0300-0000000"
              value={receiverPhone}
              onChange={(e) => setReceiverPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payerRole">Who Pays Freight? *</Label>
            <Select
              id="payerRole"
              value={payerRole}
              onChange={(e) => setPayerRole(e.target.value as PayerRole)}
            >
              <option value="sender">Sender pays</option>
              <option value="receiver">Receiver pays (To-Pay)</option>
              <option value="other">Another Account Customer</option>
            </Select>
          </div>

          {payerRole === "other" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="otherPayer">{labels.payerLabel} *</Label>
                <QuickAddPartyDialog
                  defaultType="customer"
                  triggerLabel="+ Add Payer"
                  onPartyCreated={(p) => handlePartyAdded(p, "payer")}
                />
              </div>
              <Select
                id="otherPayer"
                required
                value={otherPayerId}
                onChange={(e) => setOtherPayerId(e.target.value)}
              >
                <option value="">Select account customer...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.city ? `(${p.city})` : ""}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Route, Goods &amp; Freight</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="bookingDate">Booking Date (Karachi) *</Label>
            <Input
              id="bookingDate"
              type="date"
              required
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="origin">Origin *</Label>
            <Input
              id="origin"
              required
              placeholder="Karachi"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="destination">Destination *</Label>
            <Input
              id="destination"
              required
              placeholder="e.g. Multan, Lahore, Quetta"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="goodsDescription">{labels.goodsLabel} *</Label>
            <Input
              id="goodsDescription"
              required
              placeholder="e.g. 120 bags fertilizers / textile cartons / auto parts"
              value={goodsDescription}
              onChange={(e) => setGoodsDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="packageCount">{labels.packagesLabel} *</Label>
            <Input
              id="packageCount"
              type="number"
              min="1"
              step="1"
              required
              value={packageCount}
              onChange={(e) => setPackageCount(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="weightKg">Weight in kg (optional)</Label>
            <Input
              id="weightKg"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 4500"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agreedFreight">{labels.freightLabel} (PKR) *</Label>
            <Input
              id="agreedFreight"
              type="text"
              inputMode="decimal"
              required
              placeholder="e.g. 60000"
              className="tabular-nums font-semibold"
              value={agreedFreight}
              onChange={(e) => setAgreedFreight(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="notes">Notes / Special Instructions (optional)</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="e.g. Unload at Ghalla Mandi Gate 2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button asChild variant="outline" type="button">
          <Link href="/bilties">Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={status === "saving"}>
          {status === "saving" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving &amp; Issuing {labels.bilty}...
            </>
          ) : (
            `Save & Issue ${labels.bilty}`
          )}
        </Button>
      </div>
    </form>
  );
}
