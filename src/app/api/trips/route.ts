import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { dispatchTripSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = dispatchTripSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the dispatch details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("dispatch_trip_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_trip_date: v.trip_date,
    p_arrangement: v.arrangement,
    p_truck_id: v.truck_id,
    p_truck_number: v.truck_number,
    p_driver_name: v.driver_name,
    p_driver_phone: v.driver_phone || null,
    p_driver_party_id: v.driver_party_id,
    p_truck_owner_party_id: v.truck_owner_party_id,
    p_route_origin: v.route_origin,
    p_route_destination: v.route_destination,
    p_agreed_hire_paisa: v.arrangement === "hired" ? v.agreed_hire_paisa : 0,
    p_commission_paisa: v.arrangement === "commission" ? v.commission_paisa : 0,
    p_commission_payer_party_id:
      v.arrangement === "commission" ? v.commission_payer_party_id : null,
    p_notes: v.notes || null,
    p_booking_stops: v.booking_stops,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to dispatch truck" },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
