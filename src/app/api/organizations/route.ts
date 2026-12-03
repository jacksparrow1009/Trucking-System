import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE, getApiOrganizationContext } from "@/lib/org-context";
import { createOrganizationSchema, updateOrganizationLabelsSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createOrganizationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid organization details" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data: organization, error } = await supabase.rpc("create_organization_with_owner", {
    p_name: v.name,
    p_adda_location: v.adda_location,
    p_phone: v.phone || null,
    p_address: v.address || null,
    p_bilty_prefix: v.bilty_prefix.toUpperCase(),
    p_initial_opening_cash_paisa: v.initial_opening_cash,
    p_owner_name: v.owner_name,
  });

  if (error || !organization) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create transport organization" },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, organization.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ organization }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateOrganizationLabelsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings payload" },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("organizations")
    .update({
      name: v.name,
      adda_location: v.adda_location,
      phone: v.phone || null,
      address: v.address || null,
      bilty_prefix: v.bilty_prefix.toUpperCase(),
      label_config: v.label_config,
    })
    .eq("id", auth.ctx.organization.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ organization: data });
}
