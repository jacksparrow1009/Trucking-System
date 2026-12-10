"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FieldError,
  fieldErrorClass,
  focusFirstInvalidField,
  isValidUuidFormat,
  tryParsePkr,
  type FieldErrors,
} from "@/components/ui/field-error";
import { LanguageToggle } from "@/components/language-toggle";
import { useI18n } from "@/components/i18n-provider";

export default function OnboardingPage() {
  const router = useRouter();
  const { locale, isUrdu, t, f } = useI18n();
  const [mode, setMode] = useState<"create" | "join">("create");

  const [orgName, setOrgName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [addaLocation, setAddaLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [biltyPrefix, setBiltyPrefix] = useState("BLT");
  const [openingCash, setOpeningCash] = useState("0");

  const [inviteToken, setInviteToken] = useState("");
  const [staffName, setStaffName] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<"orgName" | "ownerName" | "biltyPrefix" | "openingCash" | "inviteToken" | "staffName">
  >({});

  async function handleCreateOrganization(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: FieldErrors<"orgName" | "ownerName" | "biltyPrefix" | "openingCash"> = {};
    if (orgName.trim().length < 2) {
      nextErrors.orgName = isUrdu
        ? "براہ کرم تنظیم یا ٹرانسپورٹ کمپنی کا نام درج کریں۔"
        : "Please enter your organization or transport company name (at least 2 characters).";
    }
    if (ownerName.trim().length < 2) {
      nextErrors.ownerName = isUrdu
        ? "براہ کرم مالک کا پورا نام درج کریں۔"
        : "Please enter the owner's full name (at least 2 characters).";
    }
    if (!biltyPrefix.trim() || !/^[A-Za-z0-9-]+$/.test(biltyPrefix.trim())) {
      nextErrors.biltyPrefix = isUrdu
        ? "بلٹی پریفکس صرف حروف، نمبرز یا ہائفن پر مشتمل ہو (مثلاً BLT)۔"
        : "Enter a valid bilty prefix using letters, numbers, or hyphens (e.g. BLT).";
    }
    if (openingCash.trim() && !tryParsePkr(openingCash).ok) {
      nextErrors.openingCash = isUrdu
        ? "براہ کرم درست رقم درج کریں (0 یا اس سے زیادہ)۔"
        : "Enter a valid opening cash amount (0 or greater).";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }
    setFieldErrors({});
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

    const nextErrors: FieldErrors<"inviteToken" | "staffName"> = {};
    if (!inviteToken.trim()) {
      nextErrors.inviteToken = isUrdu
        ? "براہ کرم مالک کا دیا ہوا دعوت نامہ کوڈ درج کریں۔"
        : "Please paste the invitation code shared by your organization Owner.";
    } else if (!isValidUuidFormat(inviteToken)) {
      nextErrors.inviteToken = isUrdu
        ? "یہ دعوت نامہ کوڈ درست فارمیٹ میں نہیں ہے۔ پورا UUID کوڈ کاپی کریں۔"
        : "Invitation code format looks invalid. Paste the full code from Settings.";
    }
    if (staffName.trim().length < 2) {
      nextErrors.staffName = isUrdu
        ? "براہ کرم اپنا نام درج کریں (کم از کم 2 حروف)۔"
        : "Please enter your display name (at least 2 characters).";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }
    setFieldErrors({});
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
              <form onSubmit={handleCreateOrganization} noValidate className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="orgName">{f.onboardingForm.orgNameLabel}</Label>
                    <Input
                      id="orgName"
                      placeholder="Sindh Star Goods Transport"
                      className={fieldErrorClass(fieldErrors.orgName)}
                      value={orgName}
                      onChange={(e) => {
                        setOrgName(e.target.value);
                        if (fieldErrors.orgName) setFieldErrors((p) => ({ ...p, orgName: undefined }));
                      }}
                    />
                    <FieldError message={fieldErrors.orgName} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ownerName">{f.onboardingForm.ownerNameLabel}</Label>
                    <Input
                      id="ownerName"
                      placeholder="Haji Tariq Mehmood"
                      className={fieldErrorClass(fieldErrors.ownerName)}
                      value={ownerName}
                      onChange={(e) => {
                        setOwnerName(e.target.value);
                        if (fieldErrors.ownerName) setFieldErrors((p) => ({ ...p, ownerName: undefined }));
                      }}
                    />
                    <FieldError message={fieldErrors.ownerName} />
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
                      placeholder="e.g. Truck Adda, Karachi"
                      value={addaLocation}
                      onChange={(e) => setAddaLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="biltyPrefix">{f.onboardingForm.biltyPrefix}</Label>
                    <Input
                      id="biltyPrefix"
                      dir="ltr"
                      maxLength={10}
                      placeholder="BLT"
                      className={fieldErrorClass(fieldErrors.biltyPrefix)}
                      value={biltyPrefix}
                      onChange={(e) => {
                        setBiltyPrefix(e.target.value.toUpperCase());
                        if (fieldErrors.biltyPrefix) setFieldErrors((p) => ({ ...p, biltyPrefix: undefined }));
                      }}
                    />
                    <FieldError message={fieldErrors.biltyPrefix} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="openingCash">{f.onboardingForm.openingCash}</Label>
                    <Input
                      id="openingCash"
                      type="number"
                      dir="ltr"
                      min="0"
                      step="1"
                      className={fieldErrorClass(fieldErrors.openingCash)}
                      value={openingCash}
                      onChange={(e) => {
                        setOpeningCash(e.target.value);
                        if (fieldErrors.openingCash) setFieldErrors((p) => ({ ...p, openingCash: undefined }));
                      }}
                    />
                    <FieldError message={fieldErrors.openingCash} />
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
              <form onSubmit={handleAcceptInvite} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inviteToken">{f.onboardingForm.inviteCodeLabel}</Label>
                  <Input
                    id="inviteToken"
                    dir="ltr"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className={fieldErrorClass(fieldErrors.inviteToken)}
                    value={inviteToken}
                    onChange={(e) => {
                      setInviteToken(e.target.value);
                      if (fieldErrors.inviteToken) setFieldErrors((p) => ({ ...p, inviteToken: undefined }));
                    }}
                  />
                  <FieldError message={fieldErrors.inviteToken} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staffName">{f.onboardingForm.displayNameLabel}</Label>
                  <Input
                    id="staffName"
                    placeholder="Kamran Munshi"
                    className={fieldErrorClass(fieldErrors.staffName)}
                    value={staffName}
                    onChange={(e) => {
                      setStaffName(e.target.value);
                      if (fieldErrors.staffName) setFieldErrors((p) => ({ ...p, staffName: undefined }));
                    }}
                  />
                  <FieldError message={fieldErrors.staffName} />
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
