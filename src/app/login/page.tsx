import { getServerI18n } from "@/lib/i18n/server";
import { LoginClient } from "@/components/login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const { locale, t } = await getServerI18n();
  return <LoginClient locale={locale} t={t} />;
}
