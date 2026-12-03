"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "join">("create");

  // Create organization form
  const [orgName, setOrgName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [addaLocation, setAddaLocation] = useState("Maripur Truck Adda, Karachi");
  const [phone, setPhone] = useState("");
  const [biltyPrefix, setBiltyPrefix] = useState("BLT");
  const [openingCash, setOpeningCash] = useState("0");

  // Join invite form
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Welcome to Maripur Adda TMS</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create your private transport organization workspace or join an existing organization as staff.
          </p>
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
            Create Organization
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
            Join with Invite Code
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
              <CardTitle>New Transport Organization</CardTitle>
              <CardDescription>
                You will be registered as the Owner and can invite Munshi / Clerk staff next.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateOrganization} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="orgName">Organization / Transport Company Name *</Label>
                    <Input
                      id="orgName"
                      required
                      placeholder="e.g. Sindh Star Goods Transport"
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ownerName">Owner Full Name *</Label>
                    <Input
                      id="ownerName"
                      required
                      placeholder="e.g. Haji Tariq Mehmood"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Contact Phone</Label>
                    <Input
                      id="phone"
                      placeholder="0300-2100456"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="addaLocation">Primary Adda / HQ Location</Label>
                    <Input
                      id="addaLocation"
                      value={addaLocation}
                      onChange={(e) => setAddaLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="biltyPrefix">Bilty Number Prefix</Label>
                    <Input
                      id="biltyPrefix"
                      required
                      maxLength={10}
                      placeholder="BLT"
                      value={biltyPrefix}
                      onChange={(e) => setBiltyPrefix(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="openingCash">Opening Cash in Drawer (PKR)</Label>
                    <Input
                      id="openingCash"
                      type="number"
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
                      Creating Organization...
                    </>
                  ) : (
                    "Create Organization & Open Munshi Desk"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Accept Staff Invitation</CardTitle>
              <CardDescription>
                Paste the invite code generated by your organization Owner. Your email must match the invitation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAcceptInvite} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inviteToken">Invitation Code (UUID) *</Label>
                  <Input
                    id="inviteToken"
                    required
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={inviteToken}
                    onChange={(e) => setInviteToken(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staffName">Your Display Name *</Label>
                  <Input
                    id="staffName"
                    required
                    placeholder="e.g. Kamran Munshi"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Joining Organization...
                    </>
                  ) : (
                    "Join Organization"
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
