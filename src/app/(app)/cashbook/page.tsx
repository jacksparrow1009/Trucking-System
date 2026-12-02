import Link from "next/link";
import { Banknote, CheckCircle2 } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireOfficeContext } from "@/lib/office-context";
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
  const ctx = await requireOfficeContext();
  const params = await searchParams;
  const targetDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayKarachiDate();

  const supabase = await createServerSupabaseClient();
  const officeId = ctx.office.id;

  const [{ data: paymentsData }, { data: closingsData }, { data: partiesData }] =
    await Promise.all([
      supabase
        .from("payments")
        .select("*")
        .eq("office_id", officeId)
        .lte("payment_date", targetDate),
      supabase
        .from("cashbook_closings")
        .select("*")
        .eq("office_id", officeId)
        .order("closing_date", { ascending: false }),
      supabase.from("parties").select("*").eq("office_id", officeId),
    ]);

  const payments = (paymentsData ?? []) as Payment[];
  const closings = (closingsData ?? []) as CashbookClosing[];
  const partyById = new Map(((partiesData ?? []) as Party[]).map((p) => [p.id, p]));

  const summary = computeDailyCashbook({
    targetDate,
    initialOpeningCashPaisa: ctx.office.initial_opening_cash_paisa,
    payments,
    closings,
  });

  const existingClosing = closings.find((c) => c.closing_date === targetDate) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {ctx.labels.cashbook} — {formatDateKarachi(targetDate)}
          </h1>
          <p className="text-sm text-muted-foreground">
            &ldquo;How much cash should be in the drawer tonight?&rdquo; Bank transfers stay out of
            the drawer total.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form method="GET" className="flex items-center gap-2">
            <Input name="date" type="date" defaultValue={targetDate} className="w-40" />
            <Button type="submit" variant="outline">
              Go
            </Button>
          </form>
          <Button asChild>
            <Link href="/payments/new">
              <Banknote className="h-4 w-4" />
              Record Entry
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Cash Drawer Numbers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Opening Cash</CardDescription>
            <CardTitle className="tabular-nums text-2xl">
              {formatPkr(summary.openingCashPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cash Received (+)</CardDescription>
            <CardTitle className="tabular-nums text-2xl text-emerald-700">
              {formatPkr(summary.cashReceivedPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cash Paid (−)</CardDescription>
            <CardTitle className="tabular-nums text-2xl text-red-700">
              {formatPkr(summary.cashPaidPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-primary/40 bg-primary/[0.04]">
          <CardHeader className="pb-2">
            <CardDescription className="font-semibold text-primary">
              Expected Closing Cash
            </CardDescription>
            <CardTitle className="tabular-nums text-2xl text-primary">
              {formatPkr(summary.expectedClosingPaisa)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Close the Drawer Panel */}
      <Card>
        <CardHeader>
          <CardTitle>Nightly Cash Drawer Count &amp; Closing</CardTitle>
          <CardDescription>
            Compare counted notes against expected closing cash to record any shortage or excess.
          </CardDescription>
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
      <Card>
        <CardHeader>
          <CardTitle>Cash Drawer Transactions ({summary.cashTransactions.length})</CardTitle>
          <CardDescription>Only Cash entries included in drawer totals above.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {summary.cashTransactions.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No cash transactions recorded for {formatDateKarachi(targetDate)}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Receipt #</th>
                    <th className="px-4 py-3">Party &amp; Purpose</th>
                    <th className="px-4 py-3 text-right">Cash In</th>
                    <th className="px-4 py-3 text-right">Cash Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.cashTransactions.map((p) => {
                    const party = p.party_id ? partyById.get(p.party_id) : null;
                    return (
                      <tr key={p.id} className={p.is_reversal ? "bg-red-50/40" : ""}>
                        <td className="px-4 py-2.5 font-mono font-semibold">{p.receipt_number}</td>
                        <td className="px-4 py-2.5">
                          <span className="font-medium">{party?.name ?? "Office"}</span> ·{" "}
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
        <CardHeader>
          <CardTitle>
            Non-Cash Movements Today ({summary.nonCashTransactions.length}) — Excluded from Drawer
          </CardTitle>
          <CardDescription>
            Bank transfers, cheques, and mobile wallets update Party Khata and Truck Owner Dues
            without changing cash in the drawer.
          </CardDescription>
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
                          <span className="font-medium">{party?.name ?? "Office"}</span> ·{" "}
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
    </div>
  );
}
