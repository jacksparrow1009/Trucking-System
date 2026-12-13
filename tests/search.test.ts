import { describe, expect, it } from "vitest";
import { shouldQueryDatabaseForText } from "@/lib/hooks/use-debounced-value";
import {
  matchesBiltyRow,
  matchesPaymentRow,
  matchesTripRow,
  sanitizePostgrestSearch,
  type BiltyRegisterRow,
  type PaymentRegisterRow,
  type TripRegisterRow,
} from "@/lib/search/query";

describe("sanitizePostgrestSearch", () => {
  it("strips PostgREST filter syntax characters safely", () => {
    expect(sanitizePostgrestSearch("  BLT-00012, (Karachi)%*  ")).toBe("BLT-00012 Karachi");
    expect(sanitizePostgrestSearch("TKR-842")).toBe("TKR-842");
    expect(sanitizePostgrestSearch("   ")).toBe("");
  });
});

describe("matchesBiltyRow", () => {
  const sample: BiltyRegisterRow = {
    id: "b1",
    bilty_number: "BLT-00042",
    booking_date: "2026-12-04",
    origin: "Karachi",
    destination: "Multan",
    goods_description: "Fertilizer Bags",
    package_count: 120,
    agreed_freight_paisa: 6000000,
    delivery_status: "in_transit",
    sender_name: "Al-Falah Trading Co",
    receiver_name: "Multan Agro Traders",
    payer_party_id: "p1",
    payer_name: "Al-Falah Trading Co",
    trip_id: "t1",
    trip_number: "TRP-00005",
    truck_number: "TKR-842",
    allocated_paisa: 2000000,
    balance_due_paisa: 4000000,
    payment_status: "partial",
    is_commission_only: false,
    whatsapp_url: "https://wa.me/",
  };

  it("matches by bilty number, partial digits, truck plate, party, or city", () => {
    expect(matchesBiltyRow(sample, { q: "0042", date: "", status: "", pay: "" })).toBe(true);
    expect(matchesBiltyRow(sample, { q: "tkr-842", date: "", status: "", pay: "" })).toBe(true);
    expect(matchesBiltyRow(sample, { q: "falah", date: "", status: "", pay: "" })).toBe(true);
    expect(matchesBiltyRow(sample, { q: "multan", date: "", status: "", pay: "" })).toBe(true);
    expect(matchesBiltyRow(sample, { q: "quetta", date: "", status: "", pay: "" })).toBe(false);
  });

  it("filters by date, status, and freight due", () => {
    expect(matchesBiltyRow(sample, { q: "", date: "2026-12-04", status: "in_transit", pay: "due" })).toBe(true);
    expect(matchesBiltyRow(sample, { q: "", date: "2026-12-05", status: "", pay: "" })).toBe(false);
    expect(matchesBiltyRow(sample, { q: "", date: "", status: "delivered", pay: "" })).toBe(false);
  });
});

describe("matchesTripRow & matchesPaymentRow", () => {
  const trip: TripRegisterRow = {
    id: "t1",
    trip_number: "TRP-00005",
    trip_date: "2026-12-04",
    truck_number: "TKR-842",
    driver_name: "Ustad Akram",
    owner_name: "Haji Malik Transport",
    arrangement: "hired",
    route_origin: "Karachi",
    route_destination: "Lahore",
    agreed_hire_paisa: 7500000,
    commission_paisa: 0,
    status: "dispatched",
    total_stops: 2,
    delivered_stops: 1,
    in_transit_stops: 1,
  };

  const payment: PaymentRegisterRow = {
    id: "pay1",
    receipt_number: "RCP-00019",
    payment_date: "2026-12-04",
    direction: "receipt",
    method: "digital",
    purpose: "customer_freight",
    amount_paisa: 4000000,
    party_id: "p1",
    party_name: "Al-Falah Trading Co",
    reference_no: "JC-99881",
    notes: "Partial payment",
    is_reversal: false,
    reversed_at: null,
    reversal_reason: null,
    allocated_paisa: 4000000,
    unallocated_paisa: 0,
  };

  it("matches trips across plate, driver, owner, and status", () => {
    expect(matchesTripRow(trip, { q: "akram", status: "dispatched" })).toBe(true);
    expect(matchesTripRow(trip, { q: "malik", status: "" })).toBe(true);
    expect(matchesTripRow(trip, { q: "akram", status: "completed" })).toBe(false);
  });

  it("matches payments across receipt #, party, ref, method, and direction", () => {
    expect(matchesPaymentRow(payment, { q: "0019", direction: "receipt", date: "2026-12-04" })).toBe(true);
    expect(matchesPaymentRow(payment, { q: "digital", direction: "", date: "" })).toBe(true);
    expect(matchesPaymentRow(payment, { q: "99881", direction: "payout", date: "" })).toBe(false);
  });
});

describe("shouldQueryDatabaseForText", () => {
  it("skips 1-character queries and empty initial queries, triggers on 2+ chars or clear after prior DB query", () => {
    expect(shouldQueryDatabaseForText("", false)).toBe(false);
    expect(shouldQueryDatabaseForText("b", false)).toBe(false);
    expect(shouldQueryDatabaseForText("b", true)).toBe(false);
    expect(shouldQueryDatabaseForText("bl", false)).toBe(true);
    expect(shouldQueryDatabaseForText("BLT-00012", false)).toBe(true);
    expect(shouldQueryDatabaseForText("", true)).toBe(true);
  });
});
