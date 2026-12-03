import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { reversePaymentSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = reversePaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid reversal request" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("reverse_payment_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_payment_id: v.payment_id,
    p_reason: v.reason,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to reverse payment" },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: 201 });
}
