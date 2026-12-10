"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, Download, Loader2, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FieldError,
  fieldErrorClass,
  isValidEmailFormat,
  type FieldErrors,
} from "@/components/ui/field-error";
import { Tooltip } from "@/components/ui/tooltip";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useI18n } from "@/components/i18n-provider";
import type { OrganizationLabels } from "@/lib/labels";
import type { Organization, OrganizationMembership, StaffRole } from "@/lib/types";

interface InvitationRow {
  id: string;
  phone?: string | null;
  email?: string | null;
  full_name: string;
  role: StaffRole;
  token: string;
  accepted_at: string | null;
  expires_at: string;
}

export function SettingsForms({
  organization,
  labels,
  isOwner,
  staff,
  invitations,
}: {
  organization: Organization;
  labels: OrganizationLabels;
  isOwner: boolean;
  staff: OrganizationMembership[];
  invitations: InvitationRow[];
}) {
  const router = useRouter();
  const { isUrdu, t, f } = useI18n();

  const [name, setName] = useState(organization.name);
  const [addaLocation, setAddaLocation] = useState(organization.adda_location);
  const [phone, setPhone] = useState(organization.phone ?? "");
  const [address, setAddress] = useState(organization.address ?? "");
  const [biltyPrefix, setBiltyPrefix] = useState(organization.bilty_prefix);
  const [labelValues, setLabelValues] = useState<OrganizationLabels>(labels);
  const [savingLabels, setSavingLabels] = useState(false);
  const [labelMsg, setLabelMsg] = useState<string | null>(null);

  const [invPhone, setInvPhone] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invName, setInvName] = useState("");
  const [invRole, setInvRole] = useState<StaffRole>("clerk");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteFieldErrors, setInviteFieldErrors] = useState<
    FieldErrors<"invName" | "invPhone" | "invEmail">
  >({});
  const [settingsFieldErrors, setSettingsFieldErrors] = useState<
    FieldErrors<"orgName" | "biltyPrefix">
  >({});
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant?: "destructive" | "default";
    run: () => Promise<string | void>;
  } | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setLabelMsg(null);

    const nextSettingsErrors: FieldErrors<"orgName" | "biltyPrefix"> = {};
    if (name.trim().length < 2) {
      nextSettingsErrors.orgName = isUrdu
        ? "براہ کرم تنظیم کا نام درج کریں (کم از کم 2 حروف)۔"
        : "Please enter the organization name (at least 2 characters).";
    }
    if (!biltyPrefix.trim() || !/^[A-Za-z0-9-]+$/.test(biltyPrefix.trim())) {
      nextSettingsErrors.biltyPrefix = isUrdu
        ? "بلٹی پریفکس صرف حروف، نمبرز یا ہائفن پر مشتمل ہو (مثلاً BLT)۔"
        : "Enter a valid bilty prefix (letters, numbers, or hyphens only).";
    }
    if (Object.keys(nextSettingsErrors).length > 0) {
      setSettingsFieldErrors(nextSettingsErrors);
      return;
    }
    setSettingsFieldErrors({});
    setSavingLabels(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          adda_location: addaLocation,
          phone,
          address,
          bilty_prefix: biltyPrefix,
          label_config: labelValues,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLabelMsg(json.error ?? "Failed to update settings");
        return;
      }
      setLabelMsg("Saved organization details & custom document labels.");
      router.refresh();
    } catch {
      setLabelMsg("Network error while saving settings.");
    } finally {
      setSavingLabels(false);
    }
  }

  async function handleInviteStaff(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);

    const nextInvErrors: FieldErrors<"invName" | "invPhone" | "invEmail"> = {};
    if (invName.trim().length < 2) {
      nextInvErrors.invName = isUrdu
        ? "براہ کرم عملے کا پورا نام درج کریں (کم از کم 2 حروف)۔"
        : "Please enter the staff member's full name (at least 2 characters).";
    }
    if (!invPhone.trim()) {
      nextInvErrors.invPhone = isUrdu
        ? "براہ کرم عملے کا فون نمبر درج کریں (لازمی)۔"
        : "Please enter the staff member's phone number.";
    } else if (invPhone.trim().length < 7) {
      nextInvErrors.invPhone = isUrdu
        ? "فون نمبر درست نہیں لگتا (کم از کم 7 ہندسے درج کریں)۔"
        : "Please enter a valid phone number (at least 7 digits).";
    }
    if (invEmail.trim() && !isValidEmailFormat(invEmail)) {
      nextInvErrors.invEmail = isUrdu
        ? "درست ای میل درج کریں یا اس خانے کو خالی چھوڑ دیں۔"
        : "Please enter a valid email address or leave it blank.";
    }
    if (Object.keys(nextInvErrors).length > 0) {
      setInviteFieldErrors(nextInvErrors);
      return;
    }
    setInviteFieldErrors({});
    setInviting(true);
    try {
      const res = await fetch("/api/organizations/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: invPhone,
          email: invEmail,
          full_name: invName,
          role: invRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInviteError(json.error ?? "Failed to create invitation");
        return;
      }
      setInvPhone("");
      setInvEmail("");
      setInvName("");
      router.refresh();
    } catch {
      setInviteError("Network error while creating invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function executeRevokeInvite(id: string): Promise<string | void> {
    const res = await fetch(`/api/organizations/invitations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return json.error ?? "Could not delete invitation";
    }
    router.refresh();
  }

  async function executeStaffChange(
    membershipId: string,
    patch: { role?: StaffRole; status?: "active" | "disabled" }
  ): Promise<string | void> {
    const res = await fetch("/api/organizations/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membership_id: membershipId, ...patch }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return json.error ?? "Could not update staff member";
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Owner Full Ledger Export */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle>{f.settingsForm.exportTitle}</CardTitle>
            <CardDescription>{f.settingsForm.exportDesc}</CardDescription>
          </div>
          {isOwner ? (
            <Tooltip content={isUrdu ? "تمام بلٹیاں، ٹرپس اور ادائیگیاں CSV میں ڈاؤن لوڈ کریں" : "Download complete ledger CSV (bilties, trips, payments & reversals)"}>
              <Button asChild>
                <a href="/api/export/ledger">
                  <Download className="h-4 w-4" />
                  {f.settingsForm.exportBtn}
                </a>
              </Button>
            </Tooltip>
          ) : (
            <Badge variant="secondary">{f.settingsForm.ownerOnly}</Badge>
          )}
        </CardHeader>
      </Card>

      {/* Staff Management */}
      <Card>
        <CardHeader>
          <CardTitle>{f.settingsForm.staffTitle}</CardTitle>
          <CardDescription>{f.settingsForm.staffDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="divide-y rounded-md border">
            {staff.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
              >
                <div>
                  <p className="font-semibold">{m.full_name}</p>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {m.phone && (
                      <span dir="ltr" className="inline-block font-mono">
                        {m.phone}
                      </span>
                    )}
                    {m.email && (
                      <span dir="ltr" className="inline-block">
                        {m.email}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                    {m.role === "owner" ? t.common.owner : t.common.clerk}
                  </Badge>
                  <Badge variant={m.status === "active" ? "success" : "destructive"}>
                    {m.status === "active" ? t.common.active : t.common.disabled}
                  </Badge>
                  {isOwner && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const nextRole: StaffRole = m.role === "owner" ? "clerk" : "owner";
                          setConfirmAction({
                            title: isUrdu
                              ? `${m.full_name} کا عہدہ تبدیل کریں؟`
                              : `Change ${m.full_name}'s role?`,
                            description:
                              nextRole === "clerk"
                                ? isUrdu
                                  ? `${m.full_name} کو منشی / کلرک بنایا جا رہا ہے۔ وہ عملہ سنبھالنے یا ریورسل کرنے کے مجاز نہیں رہیں گے۔`
                                  : `${m.full_name} will be changed to Clerk (Munshi) and will no longer have Owner permissions.`
                                : isUrdu
                                  ? `${m.full_name} کو مالک کے مکمل اختیارات (عملہ، ریورسل، اور لیجر ایکسپورٹ) مل جائیں گے۔`
                                  : `${m.full_name} will receive full Owner permissions including staff management, reversals, and ledger export.`,
                            confirmLabel:
                              nextRole === "clerk"
                                ? f.settingsForm.makeClerk
                                : f.settingsForm.makeOwner,
                            variant: nextRole === "clerk" ? "destructive" : "default",
                            run: () => executeStaffChange(m.id, { role: nextRole }),
                          });
                        }}
                      >
                        {m.role === "owner" ? f.settingsForm.makeClerk : f.settingsForm.makeOwner}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const nextStatus = m.status === "active" ? "disabled" : "active";
                          setConfirmAction({
                            title:
                              nextStatus === "disabled"
                                ? isUrdu
                                  ? `${m.full_name} کا اکاؤنٹ بند کریں؟`
                                  : `Disable ${m.full_name}'s access?`
                                : isUrdu
                                  ? `${m.full_name} کا اکاؤنٹ دوبارہ فعال کریں؟`
                                  : `Re-enable ${m.full_name}'s access?`,
                            description:
                              nextStatus === "disabled"
                                ? isUrdu
                                  ? `${m.full_name} اس تنظیم میں لاگ ان نہیں کر سکیں گے جب تک آپ دوبارہ فعال نہ کریں۔`
                                  : `${m.full_name} will immediately lose access to this organization until re-enabled.`
                                : isUrdu
                                  ? `${m.full_name} دوبارہ اس تنظیم میں لاگ ان کر سکیں گے۔`
                                  : `${m.full_name} will regain access to this organization.`,
                            confirmLabel:
                              nextStatus === "disabled"
                                ? f.settingsForm.disable
                                : f.settingsForm.enable,
                            variant: nextStatus === "disabled" ? "destructive" : "default",
                            run: () => executeStaffChange(m.id, { status: nextStatus }),
                          });
                        }}
                      >
                        {m.status === "active" ? f.settingsForm.disable : f.settingsForm.enable}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {isOwner && (
            <form
              onSubmit={handleInviteStaff}
              noValidate
              className="space-y-3 rounded-lg border bg-muted/20 p-4"
            >
              <p className="text-sm font-semibold">{f.settingsForm.inviteTitle}</p>
              {inviteError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {inviteError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="invName">{f.settingsForm.fullName}</Label>
                  <Input
                    id="invName"
                    placeholder="Kamran Munshi"
                    className={fieldErrorClass(inviteFieldErrors.invName)}
                    value={invName}
                    onChange={(e) => {
                      setInvName(e.target.value);
                      if (inviteFieldErrors.invName) {
                        setInviteFieldErrors((p) => ({ ...p, invName: undefined }));
                      }
                    }}
                  />
                  <FieldError message={inviteFieldErrors.invName} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="invPhone">{f.settingsForm.phone}</Label>
                  <Input
                    id="invPhone"
                    type="tel"
                    dir="ltr"
                    placeholder="0300-1234567"
                    className={fieldErrorClass(inviteFieldErrors.invPhone)}
                    value={invPhone}
                    onChange={(e) => {
                      setInvPhone(e.target.value);
                      if (inviteFieldErrors.invPhone) {
                        setInviteFieldErrors((p) => ({ ...p, invPhone: undefined }));
                      }
                    }}
                  />
                  <FieldError message={inviteFieldErrors.invPhone} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="invEmail">{f.settingsForm.email}</Label>
                  <Input
                    id="invEmail"
                    type="email"
                    dir="ltr"
                    placeholder={isUrdu ? "اختیاری" : "Optional"}
                    className={fieldErrorClass(inviteFieldErrors.invEmail)}
                    value={invEmail}
                    onChange={(e) => {
                      setInvEmail(e.target.value);
                      if (inviteFieldErrors.invEmail) {
                        setInviteFieldErrors((p) => ({ ...p, invEmail: undefined }));
                      }
                    }}
                  />
                  <FieldError message={inviteFieldErrors.invEmail} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="invRole">{f.settingsForm.role}</Label>
                  <Select
                    id="invRole"
                    value={invRole}
                    onChange={(e) => setInvRole(e.target.value as StaffRole)}
                  >
                    <option value="clerk">{f.settingsForm.roleClerk}</option>
                    <option value="owner">{f.settingsForm.roleOwner}</option>
                  </Select>
                </div>
              </div>
              <Button type="submit" size="sm" disabled={inviting}>
                {inviting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {f.settingsForm.generateInviteBtn}
              </Button>
            </form>
          )}

          {isOwner && invitations.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                {f.settingsForm.pendingInvitesTitle}
              </p>
              <div className="divide-y rounded-md border">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold">
                        {inv.full_name || inv.phone || inv.email}
                      </span>
                      {inv.phone && (
                        <>
                          {" "}
                          (<span dir="ltr" className="font-mono">{inv.phone}</span>)
                        </>
                      )}
                      {inv.email && (
                        <>
                          {" "}
                          · <span dir="ltr">{inv.email}</span>
                        </>
                      )}{" "}
                      · {inv.role === "owner" ? t.common.owner : t.common.clerk}
                      <div dir="ltr" className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        Code: {inv.token}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Tooltip content={isUrdu ? "دعوت نامہ کوڈ کاپی کر کے عملے کو بھیجیں" : "Copy invite code to share with staff"}>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard?.writeText(inv.token);
                            setCopiedToken(inv.id);
                            setTimeout(() => setCopiedToken(null), 2000);
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copiedToken === inv.id ? f.settingsForm.copied : f.settingsForm.copyCode}
                        </Button>
                      </Tooltip>
                      <Tooltip content={isUrdu ? "دعوت نامہ حذف کریں" : "Delete invitation"}>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={isUrdu ? "دعوت نامہ حذف کریں" : "Delete invitation"}
                          onClick={() =>
                            setConfirmAction({
                              title: isUrdu ? "دعوت نامہ حذف کریں؟" : "Delete staff invitation?",
                              description: isUrdu
                                ? `کیا آپ واقعی ${inv.full_name || inv.phone || inv.email} کا دعوت نامہ کوڈ ختم کرنا چاہتے ہیں؟ یہ کوڈ پھر کام نہیں کرے گا۔`
                                : `Are you sure you want to delete the invite code for ${inv.full_name || inv.phone || inv.email}? This code will stop working immediately.`,
                              confirmLabel: isUrdu ? "ہاں، حذف کریں" : "Yes, Delete",
                              variant: "destructive",
                              run: () => executeRevokeInvite(inv.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Organization Profile & Adjustable Local Print Labels */}
      <Card>
        <CardHeader>
          <CardTitle>{f.settingsForm.profileTitle}</CardTitle>
          <CardDescription>{f.settingsForm.profileDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} noValidate className="space-y-4">
            {labelMsg && (
              <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4" />
                {labelMsg}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{f.settingsForm.orgName}</Label>
                <Input
                  disabled={!isOwner}
                  className={fieldErrorClass(settingsFieldErrors.orgName)}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (settingsFieldErrors.orgName) {
                      setSettingsFieldErrors((p) => ({ ...p, orgName: undefined }));
                    }
                  }}
                />
                <FieldError message={settingsFieldErrors.orgName} />
              </div>
              <div className="space-y-1.5">
                <Label>{f.settingsForm.addaLocation}</Label>
                <Input
                  disabled={!isOwner}
                  value={addaLocation}
                  onChange={(e) => setAddaLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{f.settingsForm.orgPhone}</Label>
                <Input
                  disabled={!isOwner}
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{f.settingsForm.biltyPrefix}</Label>
                <Input
                  disabled={!isOwner}
                  dir="ltr"
                  className={fieldErrorClass(settingsFieldErrors.biltyPrefix)}
                  value={biltyPrefix}
                  onChange={(e) => {
                    setBiltyPrefix(e.target.value.toUpperCase());
                    if (settingsFieldErrors.biltyPrefix) {
                      setSettingsFieldErrors((p) => ({ ...p, biltyPrefix: undefined }));
                    }
                  }}
                />
                <FieldError message={settingsFieldErrors.biltyPrefix} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{f.settingsForm.orgAddress}</Label>
                <Input
                  disabled={!isOwner}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="border-t pt-4">
              <p className="mb-3 text-sm font-semibold">{f.settingsForm.customLabelsTitle}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["bilty", "Bilty Singular"],
                    ["biltyNumber", "Bilty Number Label"],
                    ["gaariNumber", "Truck / Gaari Number Label"],
                    ["partyKhata", "Party Khata Label"],
                    ["freightLabel", "Freight Label"],
                    ["senderLabel", "Sender Label"],
                    ["receiverLabel", "Receiver Label"],
                    ["goodsLabel", "Goods Description Label"],
                    ["printHeaderNote", "Bilty Print Header Note"],
                    ["printFooterNote", "Bilty Print Footer Disclaimer"],
                  ] as Array<[keyof OrganizationLabels, string]>
                ).map(([key, title]) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs">{title}</Label>
                    <Input
                      disabled={!isOwner}
                      value={labelValues[key]}
                      onChange={(e) =>
                        setLabelValues((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            {isOwner && (
              <Button type="submit" disabled={savingLabels}>
                {savingLabels ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  f.settingsForm.saveSettingsBtn
                )}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={confirmAction?.title ?? ""}
        description={confirmAction?.description ?? ""}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant ?? "destructive"}
        onConfirm={async () => {
          if (confirmAction) {
            return confirmAction.run();
          }
        }}
      />
    </div>
  );
}
