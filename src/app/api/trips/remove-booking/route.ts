import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { removeTripBookingSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = removeTripBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid unassign request" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("remove_booking_from_trip_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_trip_id: parsed.data.trip_id,
    p_booking_id: parsed.data.booking_id,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not remove bilty from trip" },
      { status: 400 }
    );
  }

  return NextResponse.json(data);
}
