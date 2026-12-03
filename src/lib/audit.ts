import { formatPkr } from "@/lib/format";
import { formatMethodLabel, formatPurposeLabel } from "@/lib/ledger/engine";
import type {
  Booking,
  CashbookClosing,
  DeliveryConfirmation,
  OrganizationMembership,
  Party,
  Payment,
  Trip,
} from "@/lib/types";

export type AuditCategory =
  | "bilty"
  | "trip"
  | "delivery"
  | "payment"
  | "correction"
  | "cashbook";

export interface AuditEvent {
  id: string;
  timestamp: string;
  category: AuditCategory;
  title: string;
  reference: string;
  details: string;
  actorName: string;
  actorRole: string;
  amountLabel?: string;
  href?: string;
  severity: "normal" | "warning" | "danger" | "success";
}

function resolveActor(
  userId: string | null | undefined,
  staffByUserId: Map<string, OrganizationMembership>
): { name: string; role: string } {
  if (!userId) return { name: "System / Seed", role: "system" };
  const member = staffByUserId.get(userId);
  if (!member) return { name: "Staff Member", role: "staff" };
  return { name: member.full_name, role: member.role };
}

export function buildOrganizationAuditTimeline(params: {
  staff: OrganizationMembership[];
  parties: Party[];
  bookings: Booking[];
  trips: Trip[];
  deliveries: DeliveryConfirmation[];
  payments: Payment[];
  closings: CashbookClosing[];
}): AuditEvent[] {
  const { staff, parties, bookings, trips, deliveries, payments, closings } = params;
  const staffByUserId = new Map(staff.map((m) => [m.user_id, m]));
  const partyById = new Map(parties.map((p) => [p.id, p]));
  const bookingById = new Map(bookings.map((b) => [b.id, b]));

  const events: AuditEvent[] = [];

  for (const b of bookings) {
    const actor = resolveActor(b.created_by, staffByUserId);
    const payer = partyById.get(b.payer_party_id)?.name ?? "Party";
    events.push({
      id: `bilty-new-${b.id}`,
      timestamp: b.created_at,
      category: "bilty",
      title: "Bilty Issued",
      reference: b.bilty_number,
      details: `${b.origin} → ${b.destination} · ${b.package_count} pkg (${b.goods_description}) · Payer: ${payer}`,
      actorName: actor.name,
      actorRole: actor.role,
      amountLabel: formatPkr(b.agreed_freight_paisa),
      href: `/bilties/${b.id}`,
      severity: "normal",
    });

    if (b.delivery_status === "cancelled" && b.cancelled_at) {
      const cancelActor = resolveActor(b.cancelled_by, staffByUserId);
      events.push({
        id: `bilty-cancel-${b.id}`,
        timestamp: b.cancelled_at,
        category: "correction",
        title: "Bilty Cancelled",
        reference: b.bilty_number,
        details: `Reason: ${b.cancel_reason ?? "Not specified"}`,
        actorName: cancelActor.name,
        actorRole: cancelActor.role,
        amountLabel: formatPkr(b.agreed_freight_paisa),
        href: `/bilties/${b.id}`,
        severity: "danger",
      });
    }
  }

  for (const t of trips) {
    const actor = resolveActor(t.created_by, staffByUserId);
    events.push({
      id: `trip-${t.id}`,
      timestamp: t.created_at,
      category: "trip",
      title: `Gaari Dispatched (${t.arrangement})`,
      reference: `${t.trip_number} · ${t.truck_number}`,
      details: `Driver: ${t.driver_name} · ${t.route_origin} → ${t.route_destination}`,
      actorName: actor.name,
      actorRole: actor.role,
      amountLabel:
        t.arrangement === "hired"
          ? `Hire ${formatPkr(t.agreed_hire_paisa)}`
          : t.arrangement === "commission"
            ? `Comm ${formatPkr(t.commission_paisa)}`
            : undefined,
      href: `/trips/${t.id}`,
      severity: "normal",
    });
  }

  for (const d of deliveries) {
    const actor = resolveActor(d.confirmed_by, staffByUserId);
    const booking = bookingById.get(d.booking_id);
    events.push({
      id: `del-${d.id}`,
      timestamp: d.created_at,
      category: "delivery",
      title: "Delivery Confirmed",
      reference: booking?.bilty_number ?? "Bilty",
      details: `Received by ${d.receiver_name}${d.receipt_photo_path ? " · Receipt photo attached" : ""}`,
      actorName: actor.name,
      actorRole: actor.role,
      href: `/bilties/${d.booking_id}`,
      severity: "success",
    });
  }

  for (const p of payments) {
    const actor = resolveActor(p.created_by, staffByUserId);
    const partyName = p.party_id ? partyById.get(p.party_id)?.name ?? "Party" : "Organization";

    if (p.is_reversal) {
      events.push({
        id: `pay-rev-${p.id}`,
        timestamp: p.created_at,
        category: "correction",
        title: "Posted Entry Reversed (Owner)",
        reference: p.receipt_number,
        details: `${partyName} · ${formatMethodLabel(p.method)} · Reason: ${p.reversal_reason ?? p.notes ?? "Correction"}`,
        actorName: actor.name,
        actorRole: actor.role,
        amountLabel: formatPkr(p.amount_paisa),
        href: `/payments/${p.id}/print`,
        severity: "danger",
      });
    } else {
      events.push({
        id: `pay-${p.id}`,
        timestamp: p.created_at,
        category: "payment",
        title: p.direction === "receipt" ? "Payment Received" : "Payment Paid Out",
        reference: p.receipt_number,
        details: `${partyName} · ${formatPurposeLabel(p.purpose)} (${formatMethodLabel(p.method)})${p.reference_no ? ` · Ref ${p.reference_no}` : ""}`,
        actorName: actor.name,
        actorRole: actor.role,
        amountLabel: `${p.direction === "receipt" ? "+" : "-"}${formatPkr(p.amount_paisa)}`,
        href: `/payments/${p.id}/print`,
        severity: p.reversed_at ? "warning" : "normal",
      });
    }
  }

  for (const c of closings) {
    const actor = resolveActor(c.closed_by, staffByUserId);
    events.push({
      id: `close-${c.id}`,
      timestamp: c.closed_at,
      category: "cashbook",
      title: "Cashbook Closed",
      reference: c.closing_date,
      details: `Expected ${formatPkr(c.expected_closing_paisa)} · Actual ${formatPkr(c.actual_count_paisa)} · Diff ${formatPkr(c.difference_paisa, { showSign: true })}${c.notes ? ` · ${c.notes}` : ""}`,
      actorName: actor.name,
      actorRole: actor.role,
      amountLabel: formatPkr(c.actual_count_paisa),
      href: `/cashbook?date=${c.closing_date}`,
      severity: c.difference_paisa === 0 ? "success" : "warning",
    });
  }

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return events;
}
