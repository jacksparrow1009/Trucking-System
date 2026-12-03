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
import type { OrganizationLabels } from "@/lib/labels";
import type { Organization, OrganizationMembership, StaffRole } from "@/lib/types";

interface InvitationRow {
  id: string;
  email: string;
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

  // Organization profile & local wording
  const [name, setName] = useState(organization.name);
  const [addaLocation, setAddaLocation] = useState(organization.adda_location);
  const [phone, setPhone] = useState(organization.phone ?? "");
  const [address, setAddress] = useState(organization.address ?? "");
  const [biltyPrefix, setBiltyPrefix] = useState(organization.bilty_prefix);
  const [labelValues, setLabelValues] = useState<OrganizationLabels>(labels);
  const [savingLabels, setSavingLabels] = useState(false);
  const [labelMsg, setLabelMsg] = useState<string | null>(null);

  // Staff invite
  const [invEmail, setInvEmail] = useState("");
  const [invName, setInvName] = useState("");
  const [invRole, setInvRole] = useState<StaffRole>("clerk");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setLabelMsg(null);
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
    setInviting(true);
    try {
      const res = await fetch("/api/organizations/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
      setInvEmail("");
      setInvName("");
      router.refresh();
    } catch {
      setInviteError("Network error while creating invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function handleRevokeInvite(id: string) {
    await fetch(`/api/organizations/invitations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    router.refresh();
  }

  async function handleStaffChange(membershipId: string, patch: { role?: StaffRole; status?: "active" | "disabled" }) {
    const res = await fetch("/api/organizations/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membership_id: membershipId, ...patch }),
    });
    if (!res.ok) {
      const json = await res.json();
      alert(json.error ?? "Could not update staff member");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Owner Full Ledger Export */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle>Full Organization Ledger Export</CardTitle>
            <CardDescription>
              Owner-only CSV export containing all bilties, trips, payments, and linked reversals
              with exact integer paisa and PKR values.
            </CardDescription>
          </div>
          {isOwner ? (
            <Button asChild>
              <a href="/api/export/ledger">
                <Download className="h-4 w-4" />
                Export Full Ledger (CSV)
              </a>
            </Button>
          ) : (
            <Badge variant="secondary">Owner Only</Badge>
          )}
        </CardHeader>
      </Card>

      {/* Staff Management */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Staff (Owners &amp; Clerks)</CardTitle>
          <CardDescription>
            Clerks can book goods, dispatch trucks, confirm deliveries, and post ordinary payments.
            Only Owners can manage staff, reverse posted entries, and export the full ledger.
          </CardDescription>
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
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.role === "owner" ? "default" : "secondary"} className="capitalize">
                    {m.role}
                  </Badge>
                  <Badge variant={m.status === "active" ? "success" : "destructive"} className="capitalize">
                    {m.status}
                  </Badge>
                  {isOwner && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleStaffChange(m.id, {
                            role: m.role === "owner" ? "clerk" : "owner",
                          })
                        }
                      >
                        Make {m.role === "owner" ? "Clerk" : "Owner"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          handleStaffChange(m.id, {
                            status: m.status === "active" ? "disabled" : "active",
                          })
                        }
                      >
                        {m.status === "active" ? "Disable" : "Enable"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {isOwner && (
            <form onSubmit={handleInviteStaff} className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <p className="text-sm font-semibold">Invite New Staff Member</p>
              {inviteError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {inviteError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="invName">Full Name *</Label>
                  <Input
                    id="invName"
                    required
                    placeholder="e.g. Kamran Munshi"
                    value={invName}
                    onChange={(e) => setInvName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="invEmail">Email *</Label>
                  <Input
                    id="invEmail"
                    type="email"
                    required
                    placeholder="munshi@company.pk"
                    value={invEmail}
                    onChange={(e) => setInvEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="invRole">Role</Label>
                  <Select
                    id="invRole"
                    value={invRole}
                    onChange={(e) => setInvRole(e.target.value as StaffRole)}
                  >
                    <option value="clerk">Clerk (Munshi)</option>
                    <option value="owner">Owner</option>
                  </Select>
                </div>
              </div>
              <Button type="submit" size="sm" disabled={inviting}>
                {inviting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Generate Staff Invite Code
              </Button>
            </form>
          )}

          {isOwner && invitations.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Pending Invitations (share invite code with staff to join via /onboarding)
              </p>
              <div className="divide-y rounded-md border">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{inv.full_name || inv.email}</span> (
                      {inv.email}) · <span className="capitalize">{inv.role}</span>
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        Code: {inv.token}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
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
                        {copiedToken === inv.id ? "Copied" : "Copy Code"}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRevokeInvite(inv.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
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
          <CardTitle>Organization Profile &amp; Local Document Labels</CardTitle>
          <CardDescription>
            Adjust Maripur wording and Bilty print labels easily after pilot feedback from
            transporters.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            {labelMsg && (
              <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4" />
                {labelMsg}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Organization Name</Label>
                <Input
                  disabled={!isOwner}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Primary Adda / HQ Location</Label>
                <Input
                  disabled={!isOwner}
                  value={addaLocation}
                  onChange={(e) => setAddaLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Organization Phone (shown on Bilty print)</Label>
                <Input
                  disabled={!isOwner}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bilty Prefix (e.g. BLT, SST)</Label>
                <Input
                  disabled={!isOwner}
                  value={biltyPrefix}
                  onChange={(e) => setBiltyPrefix(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Organization Address (shown on Bilty print)</Label>
                <Input
                  disabled={!isOwner}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="border-t pt-4">
              <p className="mb-3 text-sm font-semibold">Custom Document &amp; Print Labels</p>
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
                  "Save Organization Settings"
                )}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
