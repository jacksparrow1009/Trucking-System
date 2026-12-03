import { describe, expect, it } from "vitest";
import { filterPartiesByQuery } from "@/lib/party-search";
import { buildOrganizationAuditTimeline } from "@/lib/audit";
import type {
  Booking,
  CashbookClosing,
  DeliveryConfirmation,
  OrganizationMembership,
  Party,
  Payment,
  Trip,
} from "@/lib/types";

const ORG_A = "11111111-1111-4111-8111-111111111101";

const PARTIES: Party[] = [
  {
    id: "p1",
    organization_id: ORG_A,
    name: "Al-Falah Trading Co.",
    party_type: "customer",
    phone: "0300-5551100",
    city: "Karachi",
    address: null,
    notes: null,
    is_active: true,
    created_at: "2026-12-02T08:00:00+05:00",
  },
  {
    id: "p2",
    organization_id: ORG_A,
    name: "Malik Rashid Transport",
    party_type: "truck_owner",
    phone: "0333-8884400",
    city: "Multan",
    address: null,
    notes: null,
    is_active: true,
    created_at: "2026-12-02T08:00:00+05:00",
  },
];

describe("Searchable Party Combobox filter", () => {
  it("matches parties by name, city, phone, or type case-insensitively", () => {
    expect(filterPartiesByQuery(PARTIES, "falah").map((p) => p.id)).toEqual(["p1"]);
    expect(filterPartiesByQuery(PARTIES, "multan").map((p) => p.id)).toEqual(["p2"]);
    expect(filterPartiesByQuery(PARTIES, "5551100").map((p) => p.id)).toEqual(["p1"]);
    expect(filterPartiesByQuery(PARTIES, "truck owner").map((p) => p.id)).toEqual(["p2"]);
    expect(filterPartiesByQuery(PARTIES, "").length).toBe(2);
  });
});

describe("Owner Audit Log timeline builder", () => {
  it("builds a reverse-chronological, staff-attributed audit trail including reversals & cancellations", () => {
    const staff: OrganizationMembership[] = [
      {
        id: "m1",
        organization_id: ORG_A,
        user_id: "u-owner",
        full_name: "Haji Tariq",
        email: "owner@example.com",
        role: "owner",
        status: "active",
        created_at: "2026-12-01T08:00:00+05:00",
      },
      {
        id: "m2",
        organization_id: ORG_A,
        user_id: "u-clerk",
        full_name: "Kamran Munshi",
        email: "clerk@example.com",
        role: "clerk",
        status: "active",
        created_at: "2026-12-01T08:05:00+05:00",
      },
    ];

    const bookings: Booking[] = [
      {
        id: "b1",
        organization_id: ORG_A,
        bilty_number: "BLT-00001",
        booking_date: "2026-12-02",
        sender_party_id: "p1",
        receiver_party_id: "p1",
        payer_party_id: "p1",
        payer_role: "sender",
        origin: "Karachi",
        destination: "Multan",
        goods_description: "Drums",
        package_count: 10,
        weight_kg: 500,
        sender_phone: null,
        receiver_phone: null,
        agreed_freight_paisa: 6000000,
        delivery_status: "cancelled",
        notes: null,
        cancelled_at: "2026-12-02T13:00:00+05:00",
        cancelled_by: "u-clerk",
        cancel_reason: "Party postponed shipment",
        idempotency_key: "k1",
        created_by: "u-clerk",
        created_at: "2026-12-02T09:00:00+05:00",
      },
    ];

    const trips: Trip[] = [
      {
        id: "t1",
        organization_id: ORG_A,
        trip_number: "TRP-00001",
        trip_date: "2026-12-02",
        arrangement: "hired",
        truck_id: null,
        truck_number: "TKR-842",
        driver_name: "Ustad Akram",
        driver_phone: null,
        driver_party_id: null,
        truck_owner_party_id: "p2",
        route_origin: "Karachi",
        route_destination: "Multan",
        agreed_hire_paisa: 7500000,
        commission_paisa: 0,
        commission_payer_party_id: null,
        status: "dispatched",
        notes: null,
        idempotency_key: "tk1",
        created_by: "u-clerk",
        created_at: "2026-12-02T10:00:00+05:00",
      },
    ];

    const deliveries: DeliveryConfirmation[] = [
      {
        id: "d1",
        organization_id: ORG_A,
        booking_id: "b1",
        trip_id: "t1",
        receiver_name: "Saleem",
        delivered_at: "2026-12-02T14:00:00+05:00",
        receipt_photo_path: `${ORG_A}/b1/proof.png`,
        notes: null,
        confirmed_by: "u-clerk",
        created_at: "2026-12-02T14:05:00+05:00",
      },
    ];

    const payments: Payment[] = [
      {
        id: "pay-rev",
        organization_id: ORG_A,
        receipt_number: "REV-00002",
        payment_date: "2026-12-02",
        direction: "payout",
        method: "cash",
        purpose: "customer_freight",
        party_id: "p1",
        trip_id: null,
        amount_paisa: 3000000,
        reference_no: "RCP-00001",
        notes: "Reversal of RCP-00001",
        idempotency_key: "rk1",
        is_reversal: true,
        reverses_payment_id: "pay-1",
        reversed_at: null,
        reversed_by: null,
        reversal_reason: "Wrong amount entered",
        created_by: "u-owner",
        created_at: "2026-12-02T16:00:00+05:00",
      },
    ];

    const closings: CashbookClosing[] = [
      {
        id: "c1",
        organization_id: ORG_A,
        closing_date: "2026-12-02",
        opening_cash_paisa: 0,
        cash_received_paisa: 3000000,
        cash_paid_paisa: 2000000,
        expected_closing_paisa: 1000000,
        actual_count_paisa: 950000,
        difference_paisa: -50000,
        notes: "Short by Rs 500",
        closed_by: "u-clerk",
        closed_at: "2026-12-02T20:00:00+05:00",
      },
    ];

    const timeline = buildOrganizationAuditTimeline({
      staff,
      parties: PARTIES,
      bookings,
      trips,
      deliveries,
      payments,
      closings,
    });

    expect(timeline.length).toBe(6);
    // Reverse chronological: cashbook closing (20:00) first, bilty created (09:00) last
    expect(timeline[0].title).toBe("Cashbook Closed");
    expect(timeline[0].severity).toBe("warning"); // shortage variance flagged!
    expect(timeline[0].actorName).toBe("Kamran Munshi");

    const reversalEvent = timeline.find((e) => e.id === "pay-rev-pay-rev");
    expect(reversalEvent?.category).toBe("correction");
    expect(reversalEvent?.severity).toBe("danger");
    expect(reversalEvent?.actorName).toBe("Haji Tariq");
    expect(reversalEvent?.actorRole).toBe("owner");

    const cancelEvent = timeline.find((e) => e.id === "bilty-cancel-b1");
    expect(cancelEvent?.category).toBe("correction");
    expect(cancelEvent?.details).toContain("Party postponed shipment");
  });
});
