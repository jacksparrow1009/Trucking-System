"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Truck, AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FieldError,
  fieldErrorClass,
  focusFirstInvalidField,
  isValidEmailFormat,
  type FieldErrors,
} from "@/components/ui/field-error";
import { LanguageToggle } from "@/components/language-toggle";
import type { Dictionary, Locale } from "@/lib/i18n/translations";

export function LoginClient({ locale, t }: { locale: Locale; t: Dictionary }) {
  const router = useRouter();
  const isUrdu = locale === "ur";
  const { configured } = getSupabaseEnv();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"email" | "password">>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: FieldErrors<"email" | "password"> = {};
    if (!email.trim()) {
      nextErrors.email = isUrdu
        ? "براہ کرم اپنا ای میل ایڈریس درج کریں۔"
        : "Please enter your email address.";
    } else if (!isValidEmailFormat(email)) {
      nextErrors.email = isUrdu
        ? "براہ کرم درست ای میل ایڈریس درج کریں۔"
        : "Please enter a valid email address (e.g. name@company.pk).";
    }
    if (!password) {
      nextErrors.password = isUrdu
        ? "براہ کرم اپنا پاس ورڈ درج کریں۔"
        : "Please enter your password.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.10),_transparent_55%),_#f8fafc] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-end">
          <LanguageToggle locale={locale} />
        </div>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-slate-900 p-3 text-emerald-400 shadow-lg shadow-slate-900/15 ring-1 ring-emerald-500/25">
            <Truck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.common.appName}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.common.appTagline}</p>
        </div>

        {!configured && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">Supabase environment not configured yet</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Copy <code className="rounded bg-amber-100 px-1">.env.example</code> to{" "}
                  <code className="rounded bg-amber-100 px-1">.env.local</code>, add your Supabase
                  URL &amp; publishable key, apply migrations, and restart the dev server.
                </p>
              </div>
            </div>
          </div>
        )}

        <Card className="overflow-hidden shadow-md">
          <div className="h-1.5 w-full bg-gradient-to-r from-slate-900 via-emerald-600 to-emerald-500" />
          <CardHeader>
            <CardTitle>{t.auth.staffSignIn}</CardTitle>
            <CardDescription>{t.auth.staffSignInDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">{t.auth.email}</Label>
                <Input
                  id="email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="clerk-a@sindhstar.example"
                  className={fieldErrorClass(fieldErrors.email)}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.email} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{t.auth.password}</Label>
                <Input
                  id="password"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  className={fieldErrorClass(fieldErrors.password)}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.password} />
              </div>

              <Button type="submit" className="w-full" disabled={loading || !configured}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.auth.signingIn}
                  </>
                ) : (
                  t.common.signIn
                )}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              {t.auth.newOrgPrompt}{" "}
              <Link href="/signup" className="font-semibold text-primary hover:underline">
                {t.common.createAccount}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
