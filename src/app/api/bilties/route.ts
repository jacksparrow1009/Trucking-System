import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { createBiltySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createBiltySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the bilty details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("create_bilty_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_booking_date: v.booking_date,
    p_sender_party_id: v.sender_party_id,
    p_receiver_party_id: v.receiver_party_id,
    p_payer_party_id: v.payer_party_id,
    p_payer_role: v.payer_role,
    p_origin: v.origin,
    p_destination: v.destination,
    p_goods_description: v.goods_description,
    p_package_count: v.package_count,
    p_weight_kg: v.weight_kg,
    p_sender_phone: v.sender_phone || null,
    p_receiver_phone: v.receiver_phone || null,
    p_agreed_freight_paisa: v.agreed_freight_paisa,
    p_notes: v.notes || null,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not save bilty. Your form values are preserved — please retry." },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
