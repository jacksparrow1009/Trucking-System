import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { NewBiltyForm } from "@/components/new-bilty-form";
import type { Party } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewBiltyPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();

  const { data: parties } = await supabase
    .from("parties")
    .select("*")
    .eq("organization_id", ctx.organization.id)
    .eq("is_active", true)
    .order("name", { ascending: true });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{ctx.t.bilties.newTitle}</h1>
        <p className="text-sm text-muted-foreground">{ctx.t.bilties.newDesc}</p>
      </div>
      <NewBiltyForm
        initialParties={(parties ?? []) as Party[]}
        labels={ctx.labels}
        organizationName={ctx.organization.name}
        organizationPhone={ctx.organization.phone}
      />
    </div>
  );
}
