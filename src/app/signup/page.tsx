"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Truck, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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
import { useI18n } from "@/components/i18n-provider";

export default function SignupPage() {
  const router = useRouter();
  const { locale, isUrdu, t, f } = useI18n();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"fullName" | "email" | "password">>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const nextErrors: FieldErrors<"fullName" | "email" | "password"> = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = isUrdu
        ? "براہ کرم اپنا پورا نام درج کریں (کم از کم 2 حروف)۔"
        : "Please enter your full name (at least 2 characters).";
    }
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
        ? "براہ کرم پاس ورڈ درج کریں۔"
        : "Please enter a password.";
    } else if (password.length < 8) {
      nextErrors.password = isUrdu
        ? "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔"
        : "Password must be at least 8 characters long.";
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
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      if (data.session) {
        router.push("/onboarding");
        router.refresh();
      } else {
        setInfo(
          "Account created! Check your email to confirm your address, then sign in to create or join your transport organization."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.auth.createLoginTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.auth.createLoginDesc}</p>
        </div>

        <Card className="overflow-hidden shadow-md">
          <div className="h-1.5 w-full bg-gradient-to-r from-slate-900 via-emerald-600 to-emerald-500" />
          <CardHeader>
            <CardTitle>{f.onboardingForm.signupRegisterTitle}</CardTitle>
            <CardDescription>{f.onboardingForm.signupRegisterDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  {info}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="fullName">{t.auth.fullName}</Label>
                <Input
                  id="fullName"
                  placeholder="Haji Tariq Mehmood"
                  className={fieldErrorClass(fieldErrors.fullName)}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.fullName} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">{t.auth.email}</Label>
                <Input
                  id="email"
                  type="email"
                  dir="ltr"
                  placeholder="name@company.pk"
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
                <Label htmlFor="password">{f.onboardingForm.passwordMinLabel}</Label>
                <Input
                  id="password"
                  type="password"
                  dir="ltr"
                  className={fieldErrorClass(fieldErrors.password)}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                />
                <FieldError message={fieldErrors.password} />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {f.onboardingForm.creatingAccountBtn}
                  </>
                ) : (
                  t.common.createAccount
                )}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              {t.auth.alreadyHaveLogin}{" "}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                {t.common.signIn}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
