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
        <h1 className="text-2xl font-bold tracking-tight">New {ctx.labels.bilty}</h1>
        <p className="text-sm text-muted-foreground">
          A unique {ctx.labels.biltyNumber} is issued atomically when the server confirms your booking.
        </p>
      </div>
      <NewBiltyForm initialParties={(parties ?? []) as Party[]} labels={ctx.labels} />
    </div>
  );
}
