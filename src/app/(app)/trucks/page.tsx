import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { TrucksManager } from "@/components/trucks-manager";
import type { Party, Truck } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TrucksPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createServerSupabaseClient();

  const [{ data: trucksData }, { data: partiesData }] = await Promise.all([
    supabase
      .from("trucks")
      .select("*")
      .eq("organization_id", ctx.organization.id)
      .order("registration_no", { ascending: true }),
    supabase
      .from("parties")
      .select("*")
      .eq("organization_id", ctx.organization.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Gaari &amp; Fleet Register</h1>
        <p className="text-sm text-muted-foreground">
          Save owned, hired, and commission gaaris with their Malik and default driver for instant
          auto-fill when dispatching.
        </p>
      </div>
      <TrucksManager
        initialTrucks={(trucksData ?? []) as Truck[]}
        initialParties={(partiesData ?? []) as Party[]}
        gaariLabel={ctx.labels.gaariNumber}
      />
    </div>
  );
}
