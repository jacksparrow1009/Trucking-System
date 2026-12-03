import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateAllocations } from "@/lib/ledger/engine";
import type { Booking, Payment } from "@/lib/types";

const MIGRATIONS_DIR = path.resolve(__dirname, "../supabase/migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8");
}

describe("Multi-tenant Organization Isolation & Database Schema Guardrails", () => {
  const schemaSql = readMigration("20261202000100_core_schema.sql");
  const rlsSql = readMigration("20261202000200_rls_and_storage.sql");
  const orgMigrationSql = readMigration("20261204000100_rename_office_to_organization.sql");

  it("enables Row Level Security on every public table and renames tenant tables to organizations", () => {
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
    expect(orgMigrationSql).toContain("ALTER TABLE public.offices RENAME TO organizations;");
    expect(orgMigrationSql).toContain("ALTER TABLE public.office_memberships RENAME TO organization_memberships;");
    expect(orgMigrationSql).toContain("ALTER TABLE public.bookings RENAME COLUMN office_id TO organization_id;");
  });

  it("enforces same-organization composite foreign keys on cross-table references", () => {
    expect(schemaSql).toContain("FOREIGN KEY (office_id, payment_id) REFERENCES public.payments(office_id, id)");
    expect(schemaSql).toContain("FOREIGN KEY (office_id, booking_id) REFERENCES public.bookings(office_id, id)");
    expect(schemaSql).toContain("FOREIGN KEY (office_id, trip_id) REFERENCES public.trips(office_id, id)");
    expect(schemaSql).toContain("FOREIGN KEY (office_id, payer_party_id) REFERENCES public.parties(office_id, id)");
    expect(schemaSql).toContain("CONSTRAINT fk_delivery_booking_same_office");
  });

  it("prevents assigning one booking to two active trips simultaneously", () => {
    expect(schemaSql).toContain("CREATE UNIQUE INDEX uq_trip_bookings_one_active_trip");
    expect(schemaSql).toContain("WHERE is_active = true;");
  });

  it("protects posted financial entries from modification or deletion and restricts reversals to Organization Owners", () => {
    expect(schemaSql).toContain("CREATE TRIGGER protect_posted_payments_immutability");
    expect(orgMigrationSql).toContain("is_reversal = false OR public.is_org_owner(organization_id)");
    expect(orgMigrationSql).toContain("IF NOT public.is_org_owner(p_organization_id) THEN");
    expect(orgMigrationSql).toContain("Only an organization Owner can reverse posted financial entries");
  });

  it("protects delivery receipt photos in a private bucket with same-organization folder RLS", () => {
    expect(rlsSql).toContain("'delivery-proofs'");
    expect(rlsSql).toContain("false,"); // public = false
    expect(orgMigrationSql).toContain("CREATE POLICY delivery_proofs_select_same_org ON storage.objects");
    expect(orgMigrationSql).toContain("public.is_org_member(((storage.foldername(name))[1])::uuid)");
  });

  it("rejects cross-organization payment allocation in the application validation layer", () => {
    const orgAPayment: Payment = {
      id: "pay-a",
      organization_id: "org-a",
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

    const orgBBooking: Booking = {
      id: "bilty-b-org-b",
      organization_id: "org-b",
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
      payment: orgAPayment,
      existingAllocations: [],
      bookingsById: new Map([[orgBBooking.id, orgBBooking]]),
      newAllocations: [{ bookingId: orgBBooking.id, amountPaisa: 1000000 }],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Cross-organization");
    }
  });
});
