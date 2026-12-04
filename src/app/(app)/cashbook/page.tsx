import Link from "next/link";
import { Banknote, CheckCircle2 } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatDateTimeKarachi, formatPkr, todayKarachiDate } from "@/lib/format";
import {
  computeDailyCashbook,
  formatMethodLabel,
  formatPurposeLabel,
} from "@/lib/ledger/engine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CashbookCloseForm } from "@/components/cashbook-close-form";
import type { CashbookClosing, Party, Payment } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CashbookPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const ctx = await requireOrganizationContext();
  const params = await searchParams;
  const targetDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayKarachiDate();

  const supabase = await createServerSupabaseClient();
  const orgId = ctx.organization.id;

  const [{ data: paymentsData }, { data: closingsData }, { data: partiesData }] =
    await Promise.all([
      supabase
        .from("payments")
        .select("*")
        .eq("organization_id", orgId)
        .lte("payment_date", targetDate),
      supabase
        .from("cashbook_closings")
        .select("*")
        .eq("organization_id", orgId)
        .order("closing_date", { ascending: false }),
      supabase.from("parties").select("*").eq("organization_id", orgId),
    ]);

  const payments = (paymentsData ?? []) as Payment[];
  const closings = (closingsData ?? []) as CashbookClosing[];
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));

  const summary = computeDailyCashbook({
    targetDate,
    initialOpeningCashPaisa: ctx.organization.initial_opening_cash_paisa,
    payments,
    closings,
  });

  const existingClosing = closings.find((c) => c.closing_date === targetDate) ?? null;
  const { t } = ctx;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t.cashbook.title} — {formatDateKarachi(targetDate)}
          </h1>
          <p className="text-sm text-muted-foreground">{t.cashbook.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form method="GET" className="flex items-center gap-2">
            <Input name="date" type="date" defaultValue={targetDate} className="w-40" />
            <Button type="submit" variant="outline">
              {t.cashbook.go}
            </Button>
          </form>
          <Button asChild>
            <Link href="/payments/new">
              <Banknote className="h-4 w-4" />
              {t.cashbook.recordEntry}
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Cash Drawer Numbers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-slate-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.cashbook.openingCash}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {formatPkr(summary.openingCashPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.cashbook.cashReceived}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
              {formatPkr(summary.cashReceivedPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-rose-500" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.cashbook.cashPaid}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-rose-700">
              {formatPkr(summary.cashPaidPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="relative overflow-hidden border-emerald-200 bg-emerald-50/40">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-600" />
          <CardHeader className="pb-4 pt-5">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              {t.cashbook.expectedClosing}
            </CardDescription>
            <CardTitle className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
              {formatPkr(summary.expectedClosingPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Close the Drawer Panel */}
      <Card>
        <CardHeader>
          <CardTitle>{t.cashbook.nightlyCountTitle}</CardTitle>
          <CardDescription>{t.cashbook.nightlyCountDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          {existingClosing ? (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-emerald-900">
                <CheckCircle2 className="h-5 w-5" />
                Closed on {formatDateTimeKarachi(existingClosing.closed_at)}
              </div>
              <div className="tabular-nums grid gap-2 pt-1 sm:grid-cols-3">
                <div>
                  <span className="text-xs text-muted-foreground">Expected:</span>{" "}
                  <strong>{formatPkr(existingClosing.expected_closing_paisa)}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Actual Count:</span>{" "}
                  <strong>{formatPkr(existingClosing.actual_count_paisa)}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Difference:</span>{" "}
                  <strong
                    className={
                      existingClosing.difference_paisa === 0
                        ? "text-emerald-700"
                        : existingClosing.difference_paisa < 0
                          ? "text-destructive"
                          : "text-amber-700"
                    }
                  >
                    {formatPkr(existingClosing.difference_paisa, { showSign: true })}
                  </strong>
                </div>
              </div>
              {existingClosing.notes && (
                <p className="text-xs text-muted-foreground">Note: {existingClosing.notes}</p>
              )}
            </div>
          ) : (
            <CashbookCloseForm
              closingDate={targetDate}
              expectedClosingPaisa={summary.expectedClosingPaisa}
            />
          )}
        </CardContent>
      </Card>

      {/* Cash Drawer Entries */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>
            {t.cashbook.cashTxTitle} ({summary.cashTransactions.length})
          </CardTitle>
          <CardDescription>{t.cashbook.cashTxDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {summary.cashTransactions.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No cash transactions recorded for {formatDateKarachi(targetDate)}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3">Receipt #</th>
                    <th className="px-4 py-3">Party &amp; Purpose</th>
                    <th className="px-4 py-3 text-right">Cash In</th>
                    <th className="px-4 py-3 text-right">Cash Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.cashTransactions.map((p) => {
                    const party = p.party_id ? partyById.get(p.party_id) : null;
                    return (
                      <tr key={p.id} className={p.is_reversal ? "bg-red-50/40" : ""}>
                        <td className="px-4 py-2.5 font-mono font-semibold">{p.receipt_number}</td>
                        <td className="px-4 py-2.5">
                          <span className="font-medium">{party?.name ?? "Organization"}</span> ·{" "}
                          <span className="text-muted-foreground">
                            {formatPurposeLabel(p.purpose)}
                          </span>
                          {p.notes && (
                            <div className="text-xs text-muted-foreground">{p.notes}</div>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-emerald-700">
                          {p.direction === "receipt" ? formatPkr(p.amount_paisa) : "—"}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-red-700">
                          {p.direction === "payout" ? formatPkr(p.amount_paisa) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Non-Cash Bank / Digital Movements (Clearly Excluded from Drawer) */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {t.cashbook.nonCashTitle} ({summary.nonCashTransactions.length})
            </CardTitle>
            <CardDescription>{t.cashbook.nonCashDesc}</CardDescription>
          </div>
          <div className="tabular-nums flex flex-wrap gap-3 text-xs font-semibold">
            <span className="rounded bg-emerald-50 px-2.5 py-1 text-emerald-800">
              Bank/Digital In: {formatPkr(summary.nonCashReceivedPaisa)}
            </span>
            <span className="rounded bg-red-50 px-2.5 py-1 text-red-800">
              Bank/Digital Out: {formatPkr(summary.nonCashPaidPaisa)}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {summary.nonCashTransactions.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No bank transfer or non-cash entries on {formatDateKarachi(targetDate)}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Receipt #</th>
                    <th className="px-4 py-3">Party &amp; Purpose</th>
                    <th className="px-4 py-3">Method / Ref</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.nonCashTransactions.map((p) => {
                    const party = p.party_id ? partyById.get(p.party_id) : null;
                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold">{p.receipt_number}</td>
                        <td className="px-4 py-2.5">
                          <span className="font-medium">{party?.name ?? "Organization"}</span> ·{" "}
                          <span className="text-muted-foreground">
                            {formatPurposeLabel(p.purpose)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline">{formatMethodLabel(p.method)}</Badge>
                          {p.reference_no && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              {p.reference_no}
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold">
                          {p.direction === "receipt" ? "+" : "-"}
                          {formatPkr(p.amount_paisa)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Past Daily Cashbook Closings History */}
      <Card>
        <CardHeader>
          <CardTitle>{t.cashbook.historyTitle}</CardTitle>
          <CardDescription>{t.cashbook.historyDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {closings.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No days have been closed yet. Close today&apos;s drawer above to start your closing
              history.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Closing Date</th>
                    <th className="px-4 py-3 text-right">Opening</th>
                    <th className="px-4 py-3 text-right">Expected</th>
                    <th className="px-4 py-3 text-right">Actual Count</th>
                    <th className="px-4 py-3 text-right">Difference</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {closings.slice(0, 14).map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Link
                          href={`/cashbook?date=${c.closing_date}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {formatDateKarachi(c.closing_date)}
                        </Link>
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right">
                        {formatPkr(c.opening_cash_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right">
                        {formatPkr(c.expected_closing_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-semibold">
                        {formatPkr(c.actual_count_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-bold">
                        <span
                          className={
                            c.difference_paisa === 0
                              ? "text-emerald-700"
                              : c.difference_paisa < 0
                                ? "text-destructive"
                                : "text-amber-700"
                          }
                        >
                          {formatPkr(c.difference_paisa, { showSign: true })}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {c.notes ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
