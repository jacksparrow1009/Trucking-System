import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { buildOrganizationAuditTimeline } from "@/lib/audit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditLogClient } from "@/components/audit-log-client";
import type {
  Booking,
  CashbookClosing,
  DeliveryConfirmation,
  OrganizationMembership,
  Party,
  Payment,
  Trip,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function OwnerAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const activeCategory = (params.cat ?? "all").toLowerCase();

  if (!ctx.isOwner) {
    return (
      <Card className="border-amber-300 bg-amber-50/50">
        <CardHeader>
          <div className="flex items-center gap-2 text-amber-900">
            <ShieldAlert className="h-5 w-5" />
            <CardTitle>Owner Permission Required</CardTitle>
          </div>
          <CardDescription className="text-amber-950">
            The full organization Audit Log is only visible to organization Owners.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/">Return to Munshi Desk</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [
    { data: staffData },
    { data: partiesData },
    { data: bookingsData },
    { data: tripsData },
    { data: deliveriesData },
    { data: paymentsData },
    { data: closingsData },
  ] = await Promise.all([
    supabase.from("organization_memberships").select("*").eq("organization_id", orgId),
    supabase.from("parties").select("*").eq("organization_id", orgId),
    supabase
      .from("bookings")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("trips")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("delivery_confirmations")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("cashbook_closings")
      .select("*")
      .eq("organization_id", orgId)
      .order("closed_at", { ascending: false })
      .limit(60),
  ]);

  const allEvents = buildOrganizationAuditTimeline({
    staff: (staffData ?? []) as OrganizationMembership[],
    parties: (partiesData ?? []) as Party[],
    bookings: (bookingsData ?? []) as Booking[],
    trips: (tripsData ?? []) as Trip[],
    deliveries: (deliveriesData ?? []) as DeliveryConfirmation[],
    payments: (paymentsData ?? []) as Payment[],
    closings: (closingsData ?? []) as CashbookClosing[],
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">{ctx.t.directories.auditTitle}</h1>
          </div>
          <p className="text-sm text-muted-foreground">{ctx.t.directories.auditDesc}</p>
        </div>
        <Button asChild variant="outline">
          <a href="/api/export/ledger">Export Full Ledger CSV</a>
        </Button>
      </div>

      <AuditLogClient
        initialEvents={allEvents}
        initialCategory={activeCategory}
        biltiesLabel={ctx.labels.bilties}
      />
    </div>
  );
}
