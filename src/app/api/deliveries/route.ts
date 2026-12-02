import { NextResponse } from "next/server";
import { getApiOfficeContext } from "@/lib/office-context";
import { confirmDeliverySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOfficeContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = confirmDeliverySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid delivery details" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  if (v.receipt_photo_path && !v.receipt_photo_path.startsWith(`${auth.ctx.office.id}/`)) {
    return NextResponse.json(
      { error: "Receipt photo does not belong to this office." },
      { status: 403 }
    );
  }

  const { data, error } = await auth.supabase.rpc("confirm_delivery_atomic", {
    p_office_id: auth.ctx.office.id,
    p_booking_id: v.booking_id,
    p_receiver_name: v.receiver_name,
    p_delivered_at: v.delivered_at,
    p_receipt_photo_path: v.receipt_photo_path || null,
    p_notes: v.notes || null,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to confirm delivery" },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: 201 });
}
