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
import { PartyCombobox } from "@/components/party-combobox";
import { useI18n } from "@/components/i18n-provider";
import { formatDateKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import { generateIdempotencyKey } from "@/lib/utils";
import type { OrganizationLabels } from "@/lib/labels";
import type { Booking, Party, PayerRole } from "@/lib/types";

interface NewBiltyFormProps {
  initialParties: Party[];
  labels: OrganizationLabels;
}

export function NewBiltyForm({ initialParties, labels }: NewBiltyFormProps) {
  const { isUrdu, f } = useI18n();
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
        setStatus("error");
        setErrorMessage(json.error ?? "Failed to save bilty. Your entries are kept — click Retry.");
        return;
      }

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
              {f.biltyForm.issuedPrefix}:{" "}
              <span dir="ltr" className="inline-block font-mono">
                {issuedBilty.bilty_number}
              </span>
            </CardTitle>
          </div>
          <CardDescription className="text-emerald-900">
            {formatDateKarachi(issuedBilty.booking_date)} · {issuedBilty.origin} →{" "}
            {issuedBilty.destination} ·{" "}
            <strong className="tabular-nums">{formatPkr(issuedBilty.agreed_freight_paisa)}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/bilties/${issuedBilty.id}/print`}>
              <Printer className="h-4 w-4" />
              {f.biltyForm.printBtn}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={`/payments/new?booking_id=${issuedBilty.id}&party_id=${issuedBilty.payer_party_id}`}>
              <Banknote className="h-4 w-4" />
              {f.biltyForm.recordPayBtn}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={`/bilties/${issuedBilty.id}`}>{f.biltyForm.viewDetailsBtn}</Link>
          </Button>
          <Button type="button" variant="secondary" size="lg" onClick={resetForNextBilty}>
            <PlusCircle className="h-4 w-4" />
            {f.biltyForm.bookAnotherBtn}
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
            {f.common.retrySave}
          </Button>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle>{f.biltyForm.step1Title}</CardTitle>
            <CardDescription>{f.biltyForm.step1Desc}</CardDescription>
          </div>
          <QuickAddPartyDialog
            defaultType="customer"
            triggerLabel={f.biltyForm.addPartyBtn}
            onPartyCreated={(p) => handlePartyAdded(p)}
          />
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="sender">{isUrdu ? f.biltyForm.senderLabel : labels.senderLabel} *</Label>
              <QuickAddPartyDialog
                defaultType="customer"
                triggerLabel={f.biltyForm.addSenderBtn}
                onPartyCreated={(p) => handlePartyAdded(p, "sender")}
              />
            </div>
            <PartyCombobox
              id="sender"
              required
              parties={parties}
              value={senderPartyId}
              placeholder={f.biltyForm.senderPlaceholder}
              onChange={(id, found) => {
                setSenderPartyId(id);
                if (found?.phone) setSenderPhone(found.phone);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="receiver">
                {isUrdu ? f.biltyForm.receiverLabel : labels.receiverLabel} *
              </Label>
              <QuickAddPartyDialog
                defaultType="customer"
                triggerLabel={f.biltyForm.addReceiverBtn}
                onPartyCreated={(p) => handlePartyAdded(p, "receiver")}
              />
            </div>
            <PartyCombobox
              id="receiver"
              required
              parties={parties}
              value={receiverPartyId}
              placeholder={f.biltyForm.receiverPlaceholder}
              onChange={(id, found) => {
                setReceiverPartyId(id);
                if (found?.phone) setReceiverPhone(found.phone);
                if (found?.city && !destination) setDestination(found.city);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="senderPhone">{f.biltyForm.senderPhone}</Label>
            <Input
              id="senderPhone"
              dir="ltr"
              placeholder="0300-0000000"
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="receiverPhone">{f.biltyForm.receiverPhone}</Label>
            <Input
              id="receiverPhone"
              dir="ltr"
              placeholder="0300-0000000"
              value={receiverPhone}
              onChange={(e) => setReceiverPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payerRole">{f.biltyForm.whoPays}</Label>
            <Select
              id="payerRole"
              value={payerRole}
              onChange={(e) => setPayerRole(e.target.value as PayerRole)}
            >
              <option value="sender">{f.biltyForm.payerSender}</option>
              <option value="receiver">{f.biltyForm.payerReceiver}</option>
              <option value="other">{f.biltyForm.payerOther}</option>
            </Select>
          </div>

          {payerRole === "other" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="otherPayer">
                  {isUrdu ? f.biltyForm.otherPayerLabel : labels.payerLabel} *
                </Label>
                <QuickAddPartyDialog
                  defaultType="customer"
                  triggerLabel={f.biltyForm.addPayerBtn}
                  onPartyCreated={(p) => handlePartyAdded(p, "payer")}
                />
              </div>
              <PartyCombobox
                id="otherPayer"
                required
                parties={parties}
                value={otherPayerId}
                placeholder={f.biltyForm.otherPayerPlaceholder}
                onChange={(id) => setOtherPayerId(id)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{f.biltyForm.step2Title}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="bookingDate">{f.biltyForm.bookingDate}</Label>
            <Input
              id="bookingDate"
              type="date"
              dir="ltr"
              required
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="origin">{f.biltyForm.origin}</Label>
            <Input
              id="origin"
              required
              placeholder="Karachi"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="destination">{f.biltyForm.destination}</Label>
            <Input
              id="destination"
              required
              placeholder={f.biltyForm.destinationPlaceholder}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="goodsDescription">
              {isUrdu ? f.biltyForm.goodsDesc : labels.goodsLabel} *
            </Label>
            <Input
              id="goodsDescription"
              required
              placeholder={f.biltyForm.goodsPlaceholder}
              value={goodsDescription}
              onChange={(e) => setGoodsDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="packageCount">
              {isUrdu ? f.biltyForm.packages : labels.packagesLabel} *
            </Label>
            <Input
              id="packageCount"
              type="number"
              dir="ltr"
              min="1"
              step="1"
              required
              value={packageCount}
              onChange={(e) => setPackageCount(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="weightKg">{f.biltyForm.weightKg}</Label>
            <Input
              id="weightKg"
              type="number"
              dir="ltr"
              min="0"
              step="0.01"
              placeholder="e.g. 4500"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agreedFreight">
              {isUrdu ? f.biltyForm.agreedFreight : `${labels.freightLabel} (PKR) *`}
            </Label>
            <Input
              id="agreedFreight"
              type="text"
              dir="ltr"
              inputMode="decimal"
              required
              placeholder="60000"
              className="tabular-nums font-semibold"
              value={agreedFreight}
              onChange={(e) => setAgreedFreight(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="notes">{f.biltyForm.notesLabel}</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder={f.biltyForm.notesPlaceholder}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button asChild variant="outline" type="button">
          <Link href="/bilties">{f.common.cancel}</Link>
        </Button>
        <Button type="submit" size="lg" disabled={status === "saving"}>
          {status === "saving" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {f.biltyForm.submittingBtn}
            </>
          ) : (
            f.biltyForm.submitBtn
          )}
        </Button>
      </div>
    </form>
  );
}
