import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { PartiesManager } from "@/components/parties-manager";
import type { Party } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartiesPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("parties")
    .select("*")
    .eq("organization_id", ctx.organization.id)
    .eq("is_active", true)
    .order("name", { ascending: true });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Parties &amp; Contacts</h1>
        <p className="text-sm text-muted-foreground">
          Manage senders, receivers, account customers, truck owners (Maliks), and drivers.
        </p>
      </div>
      <PartiesManager initialParties={(data ?? []) as Party[]} />
    </div>
  );
}
