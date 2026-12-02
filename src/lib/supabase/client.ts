"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/lib/supabase/env";

export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient(
    url || "http://127.0.0.1:54321",
    anonKey || "placeholder-anon-key"
  );
}
