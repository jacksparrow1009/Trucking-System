import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveOrganizationLabels, type OrganizationLabels } from "@/lib/labels";
import { getServerI18n } from "@/lib/i18n/server";
import type { Dictionary, Locale } from "@/lib/i18n/translations";
import type { Organization, OrganizationMembership, StaffRole } from "@/lib/types";

export const ACTIVE_ORG_COOKIE = "maripur_active_org_id";

export interface ActiveOrganizationContext {
  userId: string;
  userEmail: string;
  organization: Organization;
  membership: OrganizationMembership;
  memberships: Array<OrganizationMembership & { organization: Organization }>;
  role: StaffRole;
  isOwner: boolean;
  labels: OrganizationLabels;
  locale: Locale;
  t: Dictionary;
}

/**
 * Load authenticated user + active organization membership for Server Components.
 * Deduplicated per-request via React cache() so layout.tsx and page.tsx never double-fetch.
 * Uses local JWT verification (getClaims) to avoid extra Auth network roundtrips on every click.
 */
export const requireOrganizationContext = cache(
  async (): Promise<ActiveOrganizationContext> => {
    const supabase = await createServerSupabaseClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    const claimEmail =
      typeof claimsData?.claims?.email === "string" ? claimsData.claims.email : "";

    if (!userId) {
      redirect("/login");
    }

    const [{ data: rows, error }, cookieStore, { locale, t }] = await Promise.all([
      supabase
        .from("organization_memberships")
        .select("*, organization:organizations(*)")
        .eq("user_id", userId)
        .eq("status", "active")
        .order("created_at", { ascending: true }),
      cookies(),
      getServerI18n(),
    ]);

    if (error || !rows || rows.length === 0) {
      redirect("/onboarding");
    }

    const memberships = rows
      .filter((r) => r.organization !== null)
      .map((r) => ({
        ...(r as unknown as OrganizationMembership),
        organization: r.organization as unknown as Organization,
      }));

    if (memberships.length === 0) {
      redirect("/onboarding");
    }

    const preferredId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;
    const active =
      memberships.find((m) => m.organization_id === preferredId) ?? memberships[0];

    return {
      userId,
      userEmail: claimEmail || active.email,
      organization: active.organization,
      membership: active,
      memberships,
      role: active.role,
      isOwner: active.role === "owner",
      labels: resolveOrganizationLabels(active.organization.label_config),
      locale,
      t,
    };
  }
);

/**
 * Load authenticated user + active organization membership for API Route Handlers.
 * Returns structured error instead of redirecting so routes respond with 401/403 JSON.
 */
export async function getApiOrganizationContext(options?: {
  requireOwner?: boolean;
}): Promise<
  | {
      ok: true;
      ctx: ActiveOrganizationContext;
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
    }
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
    .from("organization_memberships")
    .select("*, organization:organizations(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error || !rows || rows.length === 0) {
    return {
      ok: false,
      status: 403,
      error: "You do not belong to an active transport organization.",
    };
  }

  const memberships = rows
    .filter((r) => r.organization !== null)
    .map((r) => ({
      ...(r as unknown as OrganizationMembership),
      organization: r.organization as unknown as Organization,
    }));

  if (memberships.length === 0) {
    return { ok: false, status: 403, error: "No active organization found." };
  }

  const cookieStore = await cookies();
  const preferredId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;
  const active =
    memberships.find((m) => m.organization_id === preferredId) ?? memberships[0];

  if (options?.requireOwner && active.role !== "owner") {
    return {
      ok: false,
      status: 403,
      error: "Owner permission is required for this action.",
    };
  }

  const { locale, t } = await getServerI18n();

  return {
    ok: true,
    supabase,
    ctx: {
      userId: user.id,
      userEmail: user.email ?? active.email,
      organization: active.organization,
      membership: active,
      memberships,
      role: active.role,
      isOwner: active.role === "owner",
      labels: resolveOrganizationLabels(active.organization.label_config),
      locale,
      t,
    },
  };
}
