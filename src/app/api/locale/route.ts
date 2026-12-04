import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, normalizeLocale } from "@/lib/i18n/translations";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const locale = normalizeLocale(typeof body?.locale === "string" ? body.locale : "en");

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ locale });
}
