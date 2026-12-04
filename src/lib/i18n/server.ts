import { cookies } from "next/headers";
import {
  getDictionary,
  LOCALE_COOKIE,
  normalizeLocale,
  type Dictionary,
  type Locale,
} from "@/lib/i18n/translations";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
}

export async function getServerI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await getServerLocale();
  return { locale, t: getDictionary(locale) };
}
