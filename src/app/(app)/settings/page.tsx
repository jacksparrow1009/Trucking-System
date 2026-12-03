import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { SettingsForms } from "@/components/settings-forms";
import type { OrganizationMembership } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [{ data: staffData }, { data: invData }] = await Promise.all([
    supabase
      .from("organization_memberships")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: true }),
    ctx.isOwner
      ? supabase
          .from("organization_invitations")
          .select("*")
          .eq("organization_id", orgId)
          .is("accepted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Organization, Staff &amp; Labels</h1>
        <p className="text-sm text-muted-foreground">
          Manage your transport organization, staff permissions, printable document wording, and
          ledger exports.
        </p>
      </div>
      <SettingsForms
        organization={ctx.organization}
        labels={ctx.labels}
        isOwner={ctx.isOwner}
        staff={(staffData ?? []) as OrganizationMembership[]}
        invitations={(invData ?? []) as never[]}
      />
    </div>
  );
}
