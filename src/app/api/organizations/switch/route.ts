import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ACTIVE_ORG_COOKIE, getApiOrganizationContext } from "@/lib/org-context";
import { uuidSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = uuidSchema.safeParse(body?.organization_id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid organization ID" }, { status: 400 });
  }

  const match = auth.ctx.memberships.find((m) => m.organization_id === parsed.data);
  if (!match) {
    return NextResponse.json(
      { error: "You are not a member of that organization" },
      { status: 403 }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, match.organization_id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ organization_id: match.organization_id });
}
