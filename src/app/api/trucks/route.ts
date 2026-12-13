import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { createTruckSchema, updateTruckSchema } from "@/lib/validation";
import { sanitizePostgrestSearch } from "@/lib/search/query";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  const orgId = auth.ctx.organization.id;

  let matchedOwnerIds: string[] = [];
  if (safeQ) {
    const { data: matchingOwners } = await auth.supabase
      .from("parties")
      .select("id")
      .eq("organization_id", orgId)
      .or(`name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`)
      .limit(100);
    matchedOwnerIds = (matchingOwners ?? []).map((p: { id: string }) => p.id);
  }

  let query = auth.supabase
    .from("trucks")
    .select("*")
    .eq("organization_id", orgId)
    .order("registration_no", { ascending: true })
    .limit(200);

  if (safeQ) {
    const orFilters = [
      `registration_no.ilike.%${safeQ}%`,
      `default_driver_name.ilike.%${safeQ}%`,
      `default_driver_phone.ilike.%${safeQ}%`,
      `vehicle_type.ilike.%${safeQ}%`,
    ];
    if (matchedOwnerIds.length > 0) {
      orFilters.push(`owner_party_id.in.(${matchedOwnerIds.join(",")})`);
    }
    query = query.or(orFilters.join(","));
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ trucks: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createTruckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid truck details" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("trucks")
    .insert({
      organization_id: auth.ctx.organization.id,
      registration_no: v.registration_no.toUpperCase(),
      ownership_type: v.ownership_type,
      owner_party_id: v.owner_party_id || null,
      vehicle_type: v.vehicle_type || null,
      default_driver_name: v.default_driver_name || null,
      default_driver_phone: v.default_driver_phone || null,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `Gaari ${v.registration_no.toUpperCase()} is already registered in this organization.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ truck: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateTruckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid truck update" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("trucks")
    .update({
      registration_no: v.registration_no.toUpperCase(),
      ownership_type: v.ownership_type,
      owner_party_id: v.owner_party_id || null,
      vehicle_type: v.vehicle_type || null,
      default_driver_name: v.default_driver_name || null,
      default_driver_phone: v.default_driver_phone || null,
      ...(typeof v.is_active === "boolean" ? { is_active: v.is_active } : {}),
    })
    .eq("id", v.id)
    .eq("organization_id", auth.ctx.organization.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ truck: data });
}
