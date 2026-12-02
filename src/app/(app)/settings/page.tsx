import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOfficeContext } from "@/lib/office-context";
import { SettingsForms } from "@/components/settings-forms";
import type { OfficeMembership } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireOfficeContext();
  const supabase = await createServerSupabaseClient();
  const officeId = ctx.office.id;

  const [{ data: staffData }, { data: invData }] = await Promise.all([
    supabase
      .from("office_memberships")
      .select("*")
      .eq("office_id", officeId)
      .order("created_at", { ascending: true }),
    ctx.isOwner
      ? supabase
          .from("office_invitations")
          .select("*")
          .eq("office_id", officeId)
          .is("accepted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Office, Staff &amp; Labels</h1>
        <p className="text-sm text-muted-foreground">
          Manage your transport office, staff permissions, printable document wording, and ledger
          exports.
        </p>
      </div>
      <SettingsForms
        office={ctx.office}
        labels={ctx.labels}
        isOwner={ctx.isOwner}
        staff={(staffData ?? []) as OfficeMembership[]}
        invitations={(invData ?? []) as never[]}
      />
    </div>
  );
}
