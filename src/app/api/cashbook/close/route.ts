import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { closeCashbookSchema } from "@/lib/validation";
import { computeDailyCashbook } from "@/lib/ledger/engine";
import type { CashbookClosing, Payment } from "@/lib/types";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = closeCashbookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid cashbook closing input" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const orgId = auth.ctx.organization.id;

  const [{ data: payments }, { data: closings }] = await Promise.all([
    auth.supabase
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .lte("payment_date", v.closing_date),
    auth.supabase
      .from("cashbook_closings")
      .select("*")
      .eq("organization_id", orgId)
      .lt("closing_date", v.closing_date),
  ]);

  const summary = computeDailyCashbook({
    targetDate: v.closing_date,
    initialOpeningCashPaisa: auth.ctx.organization.initial_opening_cash_paisa,
    payments: (payments ?? []) as Payment[],
    closings: (closings ?? []) as CashbookClosing[],
  });

  const differencePaisa = v.actual_count_paisa - summary.expectedClosingPaisa;

  const { data: closing, error } = await auth.supabase
    .from("cashbook_closings")
    .insert({
      organization_id: orgId,
      closing_date: v.closing_date,
      opening_cash_paisa: summary.openingCashPaisa,
      cash_received_paisa: summary.cashReceivedPaisa,
      cash_paid_paisa: summary.cashPaidPaisa,
      expected_closing_paisa: summary.expectedClosingPaisa,
      actual_count_paisa: v.actual_count_paisa,
      difference_paisa: differencePaisa,
      notes: v.notes || null,
      closed_by: auth.ctx.userId,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `Cashbook for ${v.closing_date} has already been closed.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ closing }, { status: 201 });
}
