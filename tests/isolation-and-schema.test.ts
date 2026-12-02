import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateAllocations } from "@/lib/ledger/engine";
import type { Booking, Payment } from "@/lib/types";

const MIGRATIONS_DIR = path.resolve(__dirname, "../supabase/migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8");
}

describe("Multi-tenant Office Isolation & Database Schema Guardrails", () => {
  const schemaSql = readMigration("20261202000100_core_schema.sql");
  const rlsSql = readMigration("20261202000200_rls_and_storage.sql");
  const rpcsSql = readMigration("20261202000300_atomic_rpcs.sql");

  it("enables Row Level Security on every public table", () => {
    const requiredTables = [
      "offices",
      "office_sequences",
      "office_memberships",
      "office_invitations",
      "parties",
      "trucks",
      "bookings",
      "trips",
      "trip_bookings",
      "delivery_confirmations",
      "payments",
      "payment_allocations",
      "trip_expenses",
      "cashbook_closings",
    ];
    for (const table of requiredTables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it("enforces same-office composite foreign keys on cross-table references", () => {
    // Payment allocations cannot link an Office A payment to an Office B bilty
    expect(schemaSql).toContain("FOREIGN KEY (office_id, payment_id) REFERENCES public.payments(office_id, id)");
    expect(schemaSql).toContain("FOREIGN KEY (office_id, booking_id) REFERENCES public.bookings(office_id, id)");
    // Trip bookings cannot link an Office A trip to an Office B booking
    expect(schemaSql).toContain("FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id)");
    // Bookings cannot reference parties from another office
    expect(schemaSql).toContain("FOREIGN KEY (office_id, payer_party_id) REFERENCES public.parties(office_id, id)");
    // Delivery confirmations cannot link to another office's booking
    expect(schemaSql).toContain("CONSTRAINT fk_delivery_booking_same_office");
  });

  it("prevents assigning one booking to two active trips simultaneously", () => {
    expect(schemaSql).toContain("CREATE UNIQUE INDEX uq_trip_bookings_one_active_trip");
    expect(schemaSql).toContain("ON public.trip_bookings (office_id, booking_id)");
    expect(schemaSql).toContain("WHERE is_active = true;");
  });

  it("protects posted financial entries from modification or deletion and restricts reversals to Owners", () => {
    expect(schemaSql).toContain("CREATE TRIGGER protect_posted_payments_immutability");
    expect(rlsSql).toContain("is_reversal = false OR public.is_office_owner(office_id)");
    expect(rpcsSql).toContain("IF NOT public.is_office_owner(p_office_id) THEN");
    expect(rpcsSql).toContain("Only an office Owner can reverse posted financial entries");
  });

  it("protects delivery receipt photos in a private bucket with same-office folder RLS", () => {
    expect(rlsSql).toContain("'delivery-proofs'");
    expect(rlsSql).toContain("false,"); // public = false
    expect(rlsSql).toContain("CREATE POLICY delivery_proofs_select_same_office ON storage.objects");
    expect(rlsSql).toContain("public.is_office_member(((storage.foldername(name))[1])::uuid)");
  });

  it("rejects cross-office payment allocation in the application validation layer", () => {
    const officeAPayment: Payment = {
      id: "pay-a",
      office_id: "office-a",
      receipt_number: "RCP-00001",
      payment_date: "2026-12-02",
      direction: "receipt",
      method: "cash",
      purpose: "customer_freight",
      party_id: "party-a",
      trip_id: null,
      amount_paisa: 5000000,
      reference_no: null,
      notes: null,
      idempotency_key: "k1",
      is_reversal: false,
      reverses_payment_id: null,
      reversed_at: null,
      reversed_by: null,
      reversal_reason: null,
      created_by: "clerk-a",
      created_at: "2026-12-02T10:00:00+05:00",
    };

    const officeBBooking: Booking = {
      id: "bilty-b-office-b",
      office_id: "office-b",
      bilty_number: "BEC-00001",
      booking_date: "2026-12-02",
      sender_party_id: "party-b",
      receiver_party_id: "party-b2",
      payer_party_id: "party-b",
      payer_role: "sender",
      origin: "Karachi",
      destination: "Quetta",
      goods_description: "Dry Fruits",
      package_count: 10,
      weight_kg: 500,
      sender_phone: null,
      receiver_phone: null,
      agreed_freight_paisa: 5000000,
      delivery_status: "booked",
      notes: null,
      idempotency_key: "k2",
      created_by: "clerk-b",
      created_at: "2026-12-02T10:00:00+05:00",
    };

    const result = validateAllocations({
      payment: officeAPayment,
      existingAllocations: [],
      bookingsById: new Map([[officeBBooking.id, officeBBooking]]),
      newAllocations: [{ bookingId: officeBBooking.id, amountPaisa: 1000000 }],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Cross-office");
    }
  });
});
