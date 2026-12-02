import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiOfficeContext } from "@/lib/office-context";
import { uuidSchema } from "@/lib/validation";

const updateStaffSchema = z.object({
  membership_id: uuidSchema,
  role: z.enum(["owner", "clerk"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function PATCH(request: Request) {
  const auth = await getApiOfficeContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff update payload" }, { status: 400 });
  }

  const { membership_id, role, status } = parsed.data;

  // Prevent owner from disabling or demoting themselves as the sole owner
  if (membership_id === auth.ctx.membership.id && (status === "disabled" || role === "clerk")) {
    const { count } = await auth.supabase
      .from("office_memberships")
      .select("id", { count: "exact", head: true })
      .eq("office_id", auth.ctx.office.id)
      .eq("role", "owner")
      .eq("status", "active");

    if ((count ?? 0) <= 1) {
      return NextResponse.json(
        { error: "Cannot demote or disable the only active Owner of this office." },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, string> = {};
  if (role) updates.role = role;
  if (status) updates.status = status;

  const { data, error } = await auth.supabase
    .from("office_memberships")
    .update(updates)
    .eq("id", membership_id)
    .eq("office_id", auth.ctx.office.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ membership: data });
}
