import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { recordPaymentSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = recordPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the payment details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;

  // Reject over-allocation upfront before calling RPC
  const allocSum = v.allocations.reduce((s, a) => s + a.amount_paisa, 0);
  if (allocSum > v.amount_paisa) {
    return NextResponse.json(
      { error: "Total allocated to bilties cannot exceed the payment amount." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("record_payment_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_payment_date: v.payment_date,
    p_direction: v.direction,
    p_method: v.method,
    p_purpose: v.purpose,
    p_party_id: v.party_id,
    p_trip_id: v.trip_id,
    p_amount_paisa: v.amount_paisa,
    p_reference_no: v.reference_no || null,
    p_notes: v.notes || null,
    p_allocations: v.allocations,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to record payment. Form values were kept — please retry." },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
