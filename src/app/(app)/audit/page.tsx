import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateTimeKarachi } from "@/lib/format";
import { buildOrganizationAuditTimeline, type AuditCategory } from "@/lib/audit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

  const filtered =
    activeCategory === "all"
      ? allEvents
      : activeCategory === "ops"
        ? allEvents.filter((e) => e.category === "trip" || e.category === "delivery")
        : allEvents.filter((e) => e.category === (activeCategory as AuditCategory));

  const tabs = [
    { id: "all", label: `All (${allEvents.length})` },
    {
      id: "correction",
      label: `Reversals & Cancels (${allEvents.filter((e) => e.category === "correction").length})`,
    },
    { id: "payment", label: "Payments" },
    { id: "bilty", label: ctx.labels.bilties },
    { id: "ops", label: "Trips & Deliveries" },
    { id: "cashbook", label: "Cashbook Closings" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Owner Audit Log</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Every bilty, dispatch, delivery, payment, linked reversal, cancellation, and drawer
            closing attributed to individual staff logins (Asia/Karachi time).
          </p>
        </div>
        <Button asChild variant="outline">
          <a href="/api/export/ledger">Export Full Ledger CSV</a>
        </Button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            asChild
            size="sm"
            variant={activeCategory === t.id ? "default" : "outline"}
          >
            <Link href={t.id === "all" ? "/audit" : `/audit?cat=${t.id}`}>{t.label}</Link>
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No audit events recorded for this category yet.
            </p>
          ) : (
            <div className="divide-y">
              {filtered.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          ev.severity === "danger"
                            ? "destructive"
                            : ev.severity === "warning"
                              ? "warning"
                              : ev.severity === "success"
                                ? "success"
                                : "secondary"
                        }
                      >
                        {ev.title}
                      </Badge>
                      {ev.href ? (
                        <Link
                          href={ev.href}
                          className="font-mono text-sm font-bold text-primary hover:underline"
                        >
                          {ev.reference}
                        </Link>
                      ) : (
                        <span className="font-mono text-sm font-bold">{ev.reference}</span>
                      )}
                      {ev.amountLabel && (
                        <span className="tabular-nums text-xs font-semibold text-foreground">
                          · {ev.amountLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{ev.details}</p>
                  </div>

                  <div className="shrink-0 text-left text-xs text-muted-foreground sm:text-right">
                    <p className="font-semibold text-foreground">
                      {ev.actorName}{" "}
                      <span className="font-normal capitalize text-muted-foreground">
                        ({ev.actorRole})
                      </span>
                    </p>
                    <p>{formatDateTimeKarachi(ev.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
