import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { recordPaymentSchema } from "@/lib/validation";
import { buildPaymentRegisterRows, sanitizePostgrestSearch } from "@/lib/search/query";
import type { Party, Payment, PaymentAllocation } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const safeQ = sanitizePostgrestSearch(searchParams.get("q") ?? "");
  const direction = (searchParams.get("direction") ?? "").trim();
  const date = (searchParams.get("date") ?? "").trim();
  const limitParam = Number(searchParams.get("limit") ?? "150");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 10), 300) : 150;

  const orgId = auth.ctx.organization.id;
  const supabase = auth.supabase;

  let matchedPartyIds: string[] = [];
  if (safeQ) {
    const { data: matchingParties } = await supabase
      .from("parties")
      .select("id")
      .eq("organization_id", orgId)
      .or(`name.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`)
      .limit(100);
    matchedPartyIds = (matchingParties ?? []).map((p: { id: string }) => p.id);
  }

  let paymentsQuery = supabase
    .from("payments")
    .select("*")
    .eq("organization_id", orgId)
    .order("payment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (direction === "receipt" || direction === "payout") {
    paymentsQuery = paymentsQuery.eq("direction", direction);
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    paymentsQuery = paymentsQuery.eq("payment_date", date);
  }
  if (safeQ) {
    const orFilters = [
      `receipt_number.ilike.%${safeQ}%`,
      `reference_no.ilike.%${safeQ}%`,
      `notes.ilike.%${safeQ}%`,
    ];
    const lower = safeQ.toLowerCase();
    const matchedMethods = (
      [
        ["cash", "cash"],
        ["bank_transfer", "bank transfer"],
        ["cheque", "cheque check"],
        ["digital", "digital jazzcash easypaisa raast"],
      ] as const
    )
      .filter(([enumVal, aliases]) => enumVal.includes(lower) || aliases.includes(lower))
      .map(([enumVal]) => enumVal);
    if (matchedMethods.length > 0) {
      orFilters.push(`method.in.(${matchedMethods.join(",")})`);
    }
    const matchedPurposes = (
      [
        "customer_freight",
        "truck_hire_payment",
        "commission_receipt",
        "driver_advance",
        "driver_advance_return",
        "trip_expense_direct",
        "office_expense",
        "other",
      ] as const
    ).filter((p) => p.includes(lower) || p.replace(/_/g, " ").includes(lower));
    if (matchedPurposes.length > 0) {
      orFilters.push(`purpose.in.(${matchedPurposes.join(",")})`);
    }
    if (matchedPartyIds.length > 0) {
      orFilters.push(`party_id.in.(${matchedPartyIds.join(",")})`);
    }
    paymentsQuery = paymentsQuery.or(orFilters.join(","));
  }

  const { data: paymentsData, error: paymentsError } = await paymentsQuery;
  if (paymentsError) {
    return NextResponse.json({ error: paymentsError.message }, { status: 500 });
  }

  const payments = (paymentsData ?? []) as Payment[];
  if (payments.length === 0) {
    return NextResponse.json({ rows: [] });
  }

  const paymentIds = payments.map((p) => p.id);
  const partyIds = Array.from(
    new Set(payments.map((p) => p.party_id).filter((id): id is string => Boolean(id)))
  );

  const [{ data: allocationsData }, { data: partiesData }] = await Promise.all([
    supabase
      .from("payment_allocations")
      .select("*")
      .eq("organization_id", orgId)
      .in("payment_id", paymentIds),
    partyIds.length > 0
      ? supabase.from("parties").select("*").eq("organization_id", orgId).in("id", partyIds)
      : Promise.resolve({ data: [] }),
  ]);

  const rows = buildPaymentRegisterRows({
    payments,
    allocations: (allocationsData ?? []) as PaymentAllocation[],
    parties: (partiesData ?? []) as Party[],
  });

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = recordPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Please check the payment details",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const v = parsed.data;

  // Reject over-allocation upfront before calling RPC
  const allocSum = v.allocations.reduce((s, a) => s + a.amount_paisa, 0);
  if (allocSum > v.amount_paisa) {
    return NextResponse.json(
      { error: "Total allocated to bilties cannot exceed the payment amount." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("record_payment_atomic", {
    p_organization_id: auth.ctx.organization.id,
    p_idempotency_key: v.idempotency_key,
    p_payment_date: v.payment_date,
    p_direction: v.direction,
    p_method: v.method,
    p_purpose: v.purpose,
    p_party_id: v.party_id,
    p_trip_id: v.trip_id,
    p_amount_paisa: v.amount_paisa,
    p_reference_no: v.reference_no || null,
    p_notes: v.notes || null,
    p_allocations: v.allocations,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to record payment. Form values were kept — please retry." },
      { status: 400 }
    );
  }

  return NextResponse.json(data, { status: data.replayed ? 200 : 201 });
}
