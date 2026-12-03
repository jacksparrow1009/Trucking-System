import { NextResponse } from "next/server";
import { getApiOrganizationContext } from "@/lib/org-context";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { formatMethodLabel, formatPurposeLabel } from "@/lib/ledger/engine";
import type { Booking, Party, Payment, Trip } from "@/lib/types";

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET() {
  const auth = await getApiOrganizationContext({ requireOwner: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const orgId = auth.ctx.organization.id;

  const [{ data: parties }, { data: bookings }, { data: trips }, { data: payments }] =
    await Promise.all([
      auth.supabase.from("parties").select("*").eq("organization_id", orgId),
      auth.supabase
        .from("bookings")
        .select("*")
        .eq("organization_id", orgId)
        .order("booking_date", { ascending: true }),
      auth.supabase
        .from("trips")
        .select("*")
        .eq("organization_id", orgId)
        .order("trip_date", { ascending: true }),
      auth.supabase
        .from("payments")
        .select("*")
        .eq("organization_id", orgId)
        .order("payment_date", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

  const partyById = new Map(((parties ?? []) as Party[]).map((p) => [p.id, p.name]));
  const tripById = new Map(((trips ?? []) as Trip[]).map((t) => [t.id, t.trip_number]));

  const rows: string[][] = [
    [
      "Record Type",
      "Date",
      "Number / Ref",
      "Party",
      "Trip",
      "Method",
      "Purpose / Route",
      "Direction / Status",
      "Amount (PKR)",
      "Amount (Paisa)",
      "Reversal Info / Notes",
    ],
  ];

  for (const b of (bookings ?? []) as Booking[]) {
    rows.push([
      "BILTY",
      formatDateKarachi(b.booking_date),
      b.bilty_number,
      partyById.get(b.payer_party_id) ?? "",
      "",
      "",
      `${b.origin} -> ${b.destination} (${b.goods_description})`,
      b.delivery_status,
      formatPkr(b.agreed_freight_paisa),
      String(b.agreed_freight_paisa),
      b.notes ?? "",
    ]);
  }

  for (const t of (trips ?? []) as Trip[]) {
    const amount = t.arrangement === "hired" ? t.agreed_hire_paisa : t.commission_paisa;
    const partyId =
      t.arrangement === "hired" ? t.truck_owner_party_id : t.commission_payer_party_id;
    rows.push([
      `TRIP (${t.arrangement.toUpperCase()})`,
      formatDateKarachi(t.trip_date),
      t.trip_number,
      partyId ? partyById.get(partyId) ?? "" : t.driver_name,
      t.truck_number,
      "",
      `${t.route_origin} -> ${t.route_destination}`,
      t.status,
      formatPkr(amount),
      String(amount),
      t.notes ?? "",
    ]);
  }

  for (const p of (payments ?? []) as Payment[]) {
    rows.push([
      p.is_reversal ? "REVERSAL" : "PAYMENT",
      formatDateKarachi(p.payment_date),
      p.receipt_number,
      p.party_id ? partyById.get(p.party_id) ?? "" : "",
      p.trip_id ? tripById.get(p.trip_id) ?? "" : "",
      formatMethodLabel(p.method),
      formatPurposeLabel(p.purpose),
      p.direction,
      formatPkr(p.amount_paisa),
      String(p.amount_paisa),
      p.reversal_reason
        ? `Reversed: ${p.reversal_reason}`
        : [p.reference_no, p.notes].filter(Boolean).join(" | "),
    ]);
  }

  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const safeName = auth.ctx.organization.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}-full-ledger.csv"`,
    },
  });
}
