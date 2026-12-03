import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiOrganizationContext } from "@/lib/org-context";
import { uuidSchema } from "@/lib/validation";

const updateStaffSchema = z.object({
  membership_id: uuidSchema,
  role: z.enum(["owner", "clerk"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function PATCH(request: Request) {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff update payload" }, { status: 400 });
  }

  const { membership_id, role, status } = parsed.data;

  if (membership_id === auth.ctx.membership.id && (status === "disabled" || role === "clerk")) {
    const { count } = await auth.supabase
      .from("organization_memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", auth.ctx.organization.id)
      .eq("role", "owner")
      .eq("status", "active");

    if ((count ?? 0) <= 1) {
      return NextResponse.json(
        { error: "Cannot demote or disable the only active Owner of this organization." },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, string> = {};
  if (role) updates.role = role;
  if (status) updates.status = status;

  const { data, error } = await auth.supabase
    .from("organization_memberships")
    .update(updates)
    .eq("id", membership_id)
    .eq("organization_id", auth.ctx.organization.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ membership: data });
}
