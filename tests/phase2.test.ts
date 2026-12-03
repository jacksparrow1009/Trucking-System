import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildBiltyWhatsAppMessage,
  buildKhataWhatsAppMessage,
  buildWhatsAppUrl,
  normalizePakistanWhatsAppPhone,
} from "@/lib/whatsapp";
import {
  cancelBiltySchema,
  createTruckSchema,
  removeTripBookingSchema,
  updatePartySchema,
} from "@/lib/validation";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

describe("Phase 2: WhatsApp sharing & Pakistani phone normalization", () => {
  it("normalizes Pakistani mobile numbers into international wa.me format", () => {
    expect(normalizePakistanWhatsAppPhone("0300-5551100")).toBe("923005551100");
    expect(normalizePakistanWhatsAppPhone("+92 321 889 9001")).toBe("923218899001");
    expect(normalizePakistanWhatsAppPhone("00923338884400")).toBe("923338884400");
    expect(normalizePakistanWhatsAppPhone("3001234567")).toBe("923001234567");
    expect(normalizePakistanWhatsAppPhone("")).toBeNull();
  });

  it("builds accurate Bilty and Party Khata WhatsApp messages & links", () => {
    const biltyMsg = buildBiltyWhatsAppMessage({
      organizationName: "Sindh Star Goods Transport",
      organizationPhone: "0300-2100456",
      biltyNumber: "BLT-00001",
      bookingDate: "2026-12-02",
      senderName: "Al-Falah Trading Co.",
      receiverName: "Multan Agro Traders",
      origin: "Karachi",
      destination: "Multan",
      packageCount: 120,
      goodsDescription: "Chemical Drums",
      truckNumber: "TKR-842",
      driverName: "Ustad Akram",
      agreedFreightPaisa: 6000000,
      balanceDuePaisa: 3000000,
      deliveryStatus: "in_transit",
    });
    expect(biltyMsg).toContain("BLT-00001");
    expect(biltyMsg).toContain("02 Dec 2026");
    expect(biltyMsg).toContain("TKR-842");
    expect(biltyMsg).toContain("Rs 60,000");
    expect(biltyMsg).toContain("Rs 30,000");

    const url = buildWhatsAppUrl(biltyMsg, "0300-5551100");
    expect(url.startsWith("https://wa.me/923005551100?text=")).toBe(true);

    const khataMsg = buildKhataWhatsAppMessage({
      organizationName: "Sindh Star Goods Transport",
      organizationPhone: "0300-2100456",
      partyName: "Al-Falah Trading Co.",
      asOfDate: "2026-12-02",
      totalBilledPaisa: 10000000,
      totalReceivedPaisa: 3000000,
      balanceDuePaisa: 7000000,
    });
    expect(khataMsg).toContain("Al-Falah Trading Co.");
    expect(khataMsg).toContain("Rs 70,000");
  });
});

describe("Phase 2: Trucks, Parties & Operational Correction Schemas", () => {
  it("validates truck registration, party updates, cancel bilty, and trip removal payloads", () => {
    expect(
      createTruckSchema.safeParse({
        registration_no: "TKR-842",
        ownership_type: "hired",
        owner_party_id: U1,
        vehicle_type: "10-Wheeler",
        default_driver_name: "Ustad Akram",
      }).success
    ).toBe(true);

    expect(
      updatePartySchema.safeParse({
        id: U1,
        name: "Al-Falah Trading Co.",
        party_type: "customer",
        city: "Karachi",
      }).success
    ).toBe(true);

    expect(cancelBiltySchema.safeParse({ booking_id: U1, reason: "no" }).success).toBe(false);
    expect(
      cancelBiltySchema.safeParse({ booking_id: U1, reason: "Shipment cancelled by party" }).success
    ).toBe(true);

    expect(
      removeTripBookingSchema.safeParse({ trip_id: U1, booking_id: U2 }).success
    ).toBe(true);
  });

  it("enforces same-office authorization and financial safety in Migration 0004 RPCs", () => {
    const sql = fs.readFileSync(
      path.resolve(
        __dirname,
        "../supabase/migrations/20261204000100_rename_office_to_organization.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.remove_booking_from_trip_atomic");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.cancel_bilty_atomic");
    expect(sql).toContain("Cannot remove a delivered bilty from its trip");
    expect(sql).toContain("Cannot cancel a bilty that has active allocated payments");
    expect(sql).toContain("IF NOT public.is_org_member(p_organization_id) THEN");
  });
});
