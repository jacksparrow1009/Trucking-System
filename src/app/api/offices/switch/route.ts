import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ACTIVE_OFFICE_COOKIE, getApiOfficeContext } from "@/lib/office-context";
import { uuidSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await getApiOfficeContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = uuidSchema.safeParse(body?.office_id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid office ID" }, { status: 400 });
  }

  const match = auth.ctx.memberships.find((m) => m.office_id === parsed.data);
  if (!match) {
    return NextResponse.json({ error: "You are not a member of that office" }, { status: 403 });
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_OFFICE_COOKIE, match.office_id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ office_id: match.office_id });
}
