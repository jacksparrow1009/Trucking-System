import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { cancelBiltySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = cancelBiltySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid cancellation request" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("cancel_bilty_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_booking_id: parsed.data.booking_id,
    p_reason: parsed.data.reason,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not cancel bilty" },
      { status: 400 }
    );
  }

  return NextResponse.json(data);
}
