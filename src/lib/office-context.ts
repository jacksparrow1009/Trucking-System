import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveOfficeLabels, type OfficeLabels } from "@/lib/labels";
import type { Office, OfficeMembership, StaffRole } from "@/lib/types";

export const ACTIVE_OFFICE_COOKIE = "maripur_active_office_id";

export interface ActiveOfficeContext {
  userId: string;
  userEmail: string;
  office: Office;
  membership: OfficeMembership;
  memberships: Array<OfficeMembership & { office: Office }>;
  role: StaffRole;
  isOwner: boolean;
  labels: OfficeLabels;
}

/**
 * Load authenticated user + active office membership for Server Components.
 * Redirects to /login if unauthenticated, or /onboarding if user has no active office.
 */
export async function requireOfficeContext(): Promise<ActiveOfficeContext> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: rows, error } = await supabase
    .from("office_memberships")
    .select("*, office:offices(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error || !rows || rows.length === 0) {
    redirect("/onboarding");
  }

  const memberships = rows
    .filter((r) => r.office !== null)
    .map((r) => ({
      ...(r as unknown as OfficeMembership),
      office: r.office as unknown as Office,
    }));

  if (memberships.length === 0) {
    redirect("/onboarding");
  }

  const cookieStore = await cookies();
  const preferredId = cookieStore.get(ACTIVE_OFFICE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.office_id === preferredId) ?? memberships[0];

  return {
    userId: user.id,
    userEmail: user.email ?? active.email,
    office: active.office,
    membership: active,
    memberships,
    role: active.role,
    isOwner: active.role === "owner",
    labels: resolveOfficeLabels(active.office.label_config),
  };
}

/**
 * Load authenticated user + active office membership for API Route Handlers.
 * Returns null instead of redirecting so routes can respond with 401/403 JSON.
 */
export async function getApiOfficeContext(options?: {
  requireOwner?: boolean;
}): Promise<
  | { ok: true; ctx: ActiveOfficeContext; supabase: Awaited<ReturnType<typeof createServerSupabaseClient>> }
  | { ok: false; status: 401 | 403; error: string }
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, status: 401, error: "Please sign in to continue." };
  }

  const { data: rows, error } = await supabase
    .from("office_memberships")
    .select("*, office:offices(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error || !rows || rows.length === 0) {
    return { ok: false, status: 403, error: "You do not belong to an active transport office." };
  }

  const memberships = rows
    .filter((r) => r.office !== null)
    .map((r) => ({
      ...(r as unknown as OfficeMembership),
      office: r.office as unknown as Office,
    }));

  if (memberships.length === 0) {
    return { ok: false, status: 403, error: "No active office found." };
  }

  const cookieStore = await cookies();
  const preferredId = cookieStore.get(ACTIVE_OFFICE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.office_id === preferredId) ?? memberships[0];

  if (options?.requireOwner && active.role !== "owner") {
    return {
      ok: false,
      status: 403,
      error: "Owner permission is required for this action.",
    };
  }

  return {
    ok: true,
    supabase,
    ctx: {
      userId: user.id,
      userEmail: user.email ?? active.email,
      office: active.office,
      membership: active,
      memberships,
      role: active.role,
      isOwner: active.role === "owner",
      labels: resolveOfficeLabels(active.office.label_config),
    },
  };
}
