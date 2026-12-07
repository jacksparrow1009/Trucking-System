import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE, getApiOrganizationContext } from "@/lib/org-context";
import { inviteStaffSchema, uuidSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid invitation details" },
      { status: 400 }
    );
  }

  const { email, phone, full_name, role } = parsed.data;
  const { data, error } = await auth.supabase
    .from("organization_invitations")
    .insert({
      organization_id: auth.ctx.organization.id,
      phone,
      email: email ? email.toLowerCase() : null,
      full_name,
      role,
      invited_by: auth.ctx.userId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ invitation: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const tokenParsed = uuidSchema.safeParse(body?.token);
  if (!tokenParsed.success) {
    return NextResponse.json({ error: "Invalid invite token" }, { status: 400 });
  }

  const fullName = typeof body?.full_name === "string" ? body.full_name.trim() : "";

  const { data: membership, error } = await supabase.rpc("accept_organization_invitation", {
    p_token: tokenParsed.data,
    p_full_name: fullName,
  });

  if (error || !membership) {
    return NextResponse.json(
      { error: error?.message ?? "Could not accept invitation" },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, membership.organization_id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ membership });
}

export async function DELETE(request: Request) {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const idParsed = uuidSchema.safeParse(searchParams.get("id"));
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid invitation ID" }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("organization_invitations")
    .delete()
    .eq("id", idParsed.data)
    .eq("organization_id", auth.ctx.organization.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
