"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageToggle } from "@/components/language-toggle";
import { useI18n } from "@/components/i18n-provider";

export default function OnboardingPage() {
  const router = useRouter();
  const { locale, t, f } = useI18n();
  const [mode, setMode] = useState<"create" | "join">("create");

  const [orgName, setOrgName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [addaLocation, setAddaLocation] = useState("Maripur Truck Adda, Karachi");
  const [phone, setPhone] = useState("");
  const [biltyPrefix, setBiltyPrefix] = useState("BLT");
  const [openingCash, setOpeningCash] = useState("0");

  const [inviteToken, setInviteToken] = useState("");
  const [staffName, setStaffName] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateOrganization(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          owner_name: ownerName,
          adda_location: addaLocation,
          phone,
          bilty_prefix: biltyPrefix,
          initial_opening_cash: openingCash || "0",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not create transport organization");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while creating organization. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/organizations/invitations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: inviteToken.trim(),
          full_name: staffName.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not accept invitation");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while joining organization. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.10),_transparent_55%),_#f8fafc] px-4 py-10">
      <div className="w-full max-w-xl space-y-5">
        <div className="flex justify-end">
          <LanguageToggle locale={locale} />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.auth.welcomeTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.auth.welcomeDesc}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant={mode === "create" ? "default" : "outline"}
            onClick={() => {
              setMode("create");
              setError(null);
            }}
          >
            <Building2 className="h-4 w-4" />
            {t.auth.createOrgTab}
          </Button>
          <Button
            type="button"
            variant={mode === "join" ? "default" : "outline"}
            onClick={() => {
              setMode("join");
              setError(null);
            }}
          >
            <KeyRound className="h-4 w-4" />
            {t.auth.joinInviteTab}
          </Button>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {mode === "create" ? (
          <Card>
            <CardHeader>
              <CardTitle>{f.onboardingForm.newOrgTitle}</CardTitle>
              <CardDescription>{f.onboardingForm.newOrgDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateOrganization} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="orgName">{f.onboardingForm.orgNameLabel}</Label>
                    <Input
                      id="orgName"
                      required
                      placeholder="Sindh Star Goods Transport"
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ownerName">{f.onboardingForm.ownerNameLabel}</Label>
                    <Input
                      id="ownerName"
                      required
                      placeholder="Haji Tariq Mehmood"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">{f.onboardingForm.contactPhone}</Label>
                    <Input
                      id="phone"
                      dir="ltr"
                      placeholder="0300-2100456"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="addaLocation">{f.onboardingForm.hqLocation}</Label>
                    <Input
                      id="addaLocation"
                      value={addaLocation}
                      onChange={(e) => setAddaLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="biltyPrefix">{f.onboardingForm.biltyPrefix}</Label>
                    <Input
                      id="biltyPrefix"
                      dir="ltr"
                      required
                      maxLength={10}
                      placeholder="BLT"
                      value={biltyPrefix}
                      onChange={(e) => setBiltyPrefix(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="openingCash">{f.onboardingForm.openingCash}</Label>
                    <Input
                      id="openingCash"
                      type="number"
                      dir="ltr"
                      min="0"
                      step="1"
                      value={openingCash}
                      onChange={(e) => setOpeningCash(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {f.onboardingForm.creatingOrgBtn}
                    </>
                  ) : (
                    f.onboardingForm.createOrgBtn
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{f.onboardingForm.acceptInviteTitle}</CardTitle>
              <CardDescription>{f.onboardingForm.acceptInviteDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAcceptInvite} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inviteToken">{f.onboardingForm.inviteCodeLabel}</Label>
                  <Input
                    id="inviteToken"
                    dir="ltr"
                    required
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={inviteToken}
                    onChange={(e) => setInviteToken(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staffName">{f.onboardingForm.displayNameLabel}</Label>
                  <Input
                    id="staffName"
                    required
                    placeholder="Kamran Munshi"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {f.onboardingForm.joiningOrgBtn}
                    </>
                  ) : (
                    f.onboardingForm.joinOrgBtn
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
