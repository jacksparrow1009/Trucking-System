import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { recordTripExpenseSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = recordTripExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid trip expense details" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("record_trip_expense_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_trip_id: v.trip_id,
    p_expense_date: v.expense_date,
    p_category: v.category,
    p_description: v.description,
    p_amount_paisa: v.amount_paisa,
    p_funding_source: v.funding_source,
    p_method: v.method,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to record trip expense" },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
