import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { createPartySchema, updatePartySchema } from "@/lib/validation";
import { sanitizePostgrestSearch } from "@/lib/search/query";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  const partyType = (searchParams.get("type") ?? "").trim();

  let query = auth.supabase
    .from("parties")
    .select("*")
    .eq("organization_id", auth.ctx.organization.id)
    .eq("is_active", true)
    .order("name", { ascending: true })
    .limit(200);

  if (partyType && ["customer", "truck_owner", "both", "driver"].includes(partyType)) {
    query = query.eq("party_type", partyType);
  }
  if (safeQ) {
    query = query.or(
      `name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,city.ilike.%${safeQ}%,address.ilike.%${safeQ}%`
    );
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ parties: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createPartySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid party details" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("parties")
    .insert({
      organization_id: auth.ctx.organization.id,
      name: v.name,
      party_type: v.party_type,
      phone: v.phone || null,
      city: v.city || null,
      address: v.address || null,
      notes: v.notes || null,
      created_by: auth.ctx.userId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ party: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updatePartySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid party update" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("parties")
    .update({
      name: v.name,
      party_type: v.party_type,
      phone: v.phone || null,
      city: v.city || null,
      address: v.address || null,
      notes: v.notes || null,
    })
    .eq("id", v.id)
    .eq("organization_id", auth.ctx.organization.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ party: data });
}
