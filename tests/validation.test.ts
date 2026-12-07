import { describe, expect, it } from "vitest";
import {
  createBiltySchema,
  dispatchTripSchema,
  inviteStaffSchema,
  recordPaymentSchema,
  reversePaymentSchema,
} from "@/lib/validation";
import { resolveOrganizationLabels } from "@/lib/labels";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const U3 = "33333333-3333-4333-8333-333333333333";

describe("Server-side Zod validation & customizable Trucking Desk labels", () => {
  it("parses valid bilty payloads into integer paisa and rejects invalid amounts", () => {
    const ok = createBiltySchema.safeParse({
      idempotency_key: U1,
      booking_date: "2026-12-02",
      sender_party_id: U1,
      receiver_party_id: U2,
      payer_role: "sender",
      payer_party_id: U1,
      origin: "Karachi",
      destination: "Multan",
      goods_description: "120 Bags Fertilizer",
      package_count: 120,
      weight_kg: 4800,
      agreed_freight_paisa: "60,000",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.agreed_freight_paisa).toBe(6000000);
    }

    const bad = createBiltySchema.safeParse({
      idempotency_key: U1,
      booking_date: "2026-12-02",
      sender_party_id: U1,
      receiver_party_id: U2,
      payer_role: "sender",
      payer_party_id: U1,
      origin: "Karachi",
      destination: "Multan",
      goods_description: "Drums",
      package_count: 0,
      agreed_freight_paisa: "abc",
    });
    expect(bad.success).toBe(false);
  });

  it("enforces arrangement-specific rules when dispatching a truck", () => {
    const hiredMissingOwner = dispatchTripSchema.safeParse({
      idempotency_key: U1,
      trip_date: "2026-12-02",
      arrangement: "hired",
      truck_number: "TKR-842",
      driver_name: "Ustad Akram",
      route_origin: "Karachi",
      route_destination: "Multan",
      agreed_hire_paisa: "75000",
      truck_owner_party_id: null,
      booking_stops: [{ booking_id: U2, stop_order: 1, stop_city: "Multan" }],
    });
    expect(hiredMissingOwner.success).toBe(false);

    const commZero = dispatchTripSchema.safeParse({
      idempotency_key: U1,
      trip_date: "2026-12-02",
      arrangement: "commission",
      truck_number: "QTA-991",
      driver_name: "Gul Khan",
      route_origin: "Karachi",
      route_destination: "Quetta",
      commission_paisa: "0",
      booking_stops: [{ booking_id: U2, stop_order: 1, stop_city: "Quetta" }],
    });
    expect(commZero.success).toBe(false);

    const hiredValid = dispatchTripSchema.safeParse({
      idempotency_key: U1,
      trip_date: "2026-12-02",
      arrangement: "hired",
      truck_number: "TKR-842",
      driver_name: "Ustad Akram",
      route_origin: "Karachi",
      route_destination: "Multan / Lahore",
      agreed_hire_paisa: "75000",
      truck_owner_party_id: U3,
      booking_stops: [{ booking_id: U2, stop_order: 1, stop_city: "Multan" }],
    });
    expect(hiredValid.success).toBe(true);
  });

  it("validates payment amounts and reversal reason requirement", () => {
    const zeroPay = recordPaymentSchema.safeParse({
      idempotency_key: U1,
      payment_date: "2026-12-02",
      direction: "receipt",
      method: "cash",
      purpose: "customer_freight",
      party_id: U2,
      amount_paisa: "0",
    });
    expect(zeroPay.success).toBe(false);

    const shortReason = reversePaymentSchema.safeParse({
      payment_id: U1,
      reason: "no",
    });
    expect(shortReason.success).toBe(false);
  });

  it("merges custom local transport labels over Trucking Desk defaults", () => {
    const labels = resolveOrganizationLabels({
      bilty: "Goods Bilty",
      gaariNumber: "Truck No.",
      partyKhata: "Customer Ledger",
    });
    expect(labels.bilty).toBe("Goods Bilty");
    expect(labels.gaariNumber).toBe("Truck No.");
    expect(labels.partyKhata).toBe("Customer Ledger");
    expect(labels.cashbook).toBe("Cashbook");
  });

  it("requires phone number and allows optional email when inviting staff", () => {
    const phoneOnly = inviteStaffSchema.safeParse({
      full_name: "Kamran Munshi",
      phone: "0300-1234567",
      email: "",
      role: "clerk",
    });
    expect(phoneOnly.success).toBe(true);

    const missingPhone = inviteStaffSchema.safeParse({
      full_name: "Kamran Munshi",
      phone: "",
      email: "kamran@company.pk",
      role: "clerk",
    });
    expect(missingPhone.success).toBe(false);

    const invalidEmail = inviteStaffSchema.safeParse({
      full_name: "Kamran Munshi",
      phone: "0300-1234567",
      email: "not-an-email",
      role: "clerk",
    });
    expect(invalidEmail.success).toBe(false);

    const phoneAndEmail = inviteStaffSchema.safeParse({
      full_name: "Kamran Munshi",
      phone: "0300-1234567",
      email: "kamran@company.pk",
      role: "owner",
    });
    expect(phoneAndEmail.success).toBe(true);
  });
});
