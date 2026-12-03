function cleanEnvValue(value?: string): string {
  const trimmed = (value ?? "").trim().replace(/^["']|["']$/g, "");
  if (
    !trimmed ||
    trimmed.includes("your-project-ref") ||
    trimmed.includes("your-key") ||
    trimmed.includes("your-supabase-") ||
    trimmed.includes("your-legacy-")
  ) {
    return "";
  }
  return trimmed;
}

export function getSupabaseEnv() {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const configured = url.length > 0 && anonKey.length > 0;

  return { url, anonKey, configured };
}

export function getSupabaseSecretKey(): string {
  return (
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY) ||
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}
