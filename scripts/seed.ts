/**
 * End-to-end seed & live Supabase acceptance verification script.
 *
 * Usage:
 *   npm run seed                # Seeds Office A (complete Checkpoint 2) + Office B + runs live RLS & idempotency checks
 *   npm run seed -- --stage1    # Seeds Office A paused at Checkpoint 1 (so you can demo the Rs 70,000 bank transfer live in the UI)
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local
 */

import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  computeBiltyBalance,
  computeDailyCashbook,
  computePartyKhata,
  computeTruckOwnerDues,
} from "../src/lib/ledger/engine";
import type { Booking, CashbookClosing, Payment, PaymentAllocation, Trip, TripBooking } from "../src/lib/types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
  );
  console.error("Copy .env.example to .env.local, configure Supabase (hosted or local), and retry.");
  process.exit(1);
}

const pauseAtCheckpoint1 = process.argv.includes("--stage1");

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = "DemoPassword123!";
const USERS = {
  ownerA: { email: "owner-a@sindhstar.example", name: "Haji Tariq Mehmood", role: "owner" as const },
  clerkA: { email: "clerk-a@sindhstar.example", name: "Kamran Munshi", role: "clerk" as const },
  ownerB: { email: "owner-b@balochcargo.example", name: "Sardar Naeem", role: "owner" as const },
  clerkB: { email: "clerk-b@balochcargo.example", name: "Bilal Munshi", role: "clerk" as const },
};

async function ensureUser(email: string, fullName: string): Promise<string> {
  const { data: listed } = await admin.auth.admin.listUsers();
  const existing = listed?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) return existing.id;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) throw new Error(`Failed creating user ${email}: ${error?.message}`);
  return data.user.id;
}

async function signInAs(email: string) {
  const client = createClient(SUPABASE_URL!, ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  if (error) throw new Error(`Failed sign-in for ${email}: ${error.message}`);
  return client;
}

async function main() {
  console.log("1. Creating/verifying demo users for Office A and Office B...");
  const ownerAId = await ensureUser(USERS.ownerA.email, USERS.ownerA.name);
  const clerkAId = await ensureUser(USERS.clerkA.email, USERS.clerkA.name);
  const ownerBId = await ensureUser(USERS.ownerB.email, USERS.ownerB.name);
  const clerkBId = await ensureUser(USERS.clerkB.email, USERS.clerkB.name);

  console.log("2. Resetting demo offices for clean acceptance run...");
  const { data: existingOffices } = await admin
    .from("offices")
    .select("id")
    .in("name", ["Sindh Star Goods Transport", "Balochistan Express Cargo"]);
  if (existingOffices && existingOffices.length > 0) {
    await admin
      .from("offices")
      .delete()
      .in("id", existingOffices.map((o) => o.id));
  }

  // Create Office A as Owner A via real RPC
  const ownerAClient = await signInAs(USERS.ownerA.email);
  const { data: officeA, error: errOA } = await ownerAClient.rpc("create_office_with_owner", {
    p_name: "Sindh Star Goods Transport",
    p_adda_location: "Maripur Truck Adda, Karachi",
    p_phone: "0300-2100456",
    p_address: "Plot 14, Gate 3, Maripur Truck Adda, Karachi",
    p_bilty_prefix: "BLT",
    p_initial_opening_cash_paisa: 0,
    p_owner_name: USERS.ownerA.name,
  });
  if (errOA || !officeA) throw new Error(`Office A creation failed: ${errOA?.message}`);

  // Add Clerk A to Office A
  await admin.from("office_memberships").insert({
    office_id: officeA.id,
    user_id: clerkAId,
    full_name: USERS.clerkA.name,
    email: USERS.clerkA.email,
    role: "clerk",
    status: "active",
  });

  // Create Office B as Owner B
  const ownerBClient = await signInAs(USERS.ownerB.email);
  const { data: officeB, error: errOB } = await ownerBClient.rpc("create_office_with_owner", {
    p_name: "Balochistan Express Cargo",
    p_adda_location: "Maripur Truck Adda, Karachi",
    p_phone: "0321-8899001",
    p_bilty_prefix: "BEC",
    p_initial_opening_cash_paisa: 0,
    p_owner_name: USERS.ownerB.name,
  });
  if (errOB || !officeB) throw new Error(`Office B creation failed: ${errOB?.message}`);

  await admin.from("office_memberships").insert({
    office_id: officeB.id,
    user_id: clerkBId,
    full_name: USERS.clerkB.name,
    email: USERS.clerkB.email,
    role: "clerk",
    status: "active",
  });

  // Execute the acceptance scenario as Clerk A (proving clerk permissions work end-to-end)
  console.log("3. Running Acceptance Scenario as Office A Clerk...");
  const clerkAClient = await signInAs(USERS.clerkA.email);
  const scenarioDate = "2026-12-02";

  const { data: parties, error: partyErr } = await clerkAClient
    .from("parties")
    .insert([
      { office_id: officeA.id, name: "Al-Falah Trading Co.", party_type: "customer", city: "Karachi", phone: "0300-5551100", created_by: clerkAId },
      { office_id: officeA.id, name: "Multan Agro Traders", party_type: "customer", city: "Multan", phone: "0301-6662200", created_by: clerkAId },
      { office_id: officeA.id, name: "Lahore Hardware Mart", party_type: "customer", city: "Lahore", phone: "0322-7773300", created_by: clerkAId },
      { office_id: officeA.id, name: "Malik Rashid Transport", party_type: "truck_owner", city: "Karachi", phone: "0333-8884400", created_by: clerkAId },
    ])
    .select("*");
  if (partyErr || !parties) throw new Error(`Party insert failed: ${partyErr?.message}`);

  const customer = parties.find((p) => p.name === "Al-Falah Trading Co.")!;
  const multanRec = parties.find((p) => p.name === "Multan Agro Traders")!;
  const lahoreRec = parties.find((p) => p.name === "Lahore Hardware Mart")!;
  const truckOwner = parties.find((p) => p.name === "Malik Rashid Transport")!;

  // Book Bilty A (Rs 60,000 -> Multan) and Bilty B (Rs 40,000 -> Lahore)
  const { data: resA, error: errA } = await clerkAClient.rpc("create_bilty_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-000000000001",
    p_booking_date: scenarioDate,
    p_sender_party_id: customer.id,
    p_receiver_party_id: multanRec.id,
    p_payer_party_id: customer.id,
    p_payer_role: "sender",
    p_origin: "Karachi",
    p_destination: "Multan",
    p_goods_description: "120 Bags Industrial Chemical Drums",
    p_package_count: 120,
    p_weight_kg: 4800,
    p_sender_phone: customer.phone,
    p_receiver_phone: multanRec.phone,
    p_agreed_freight_paisa: 6000000,
  });
  if (errA) throw new Error(`Bilty A failed: ${errA.message}`);
  const biltyA = resA.booking as Booking;

  const { data: resB, error: errB } = await clerkAClient.rpc("create_bilty_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-000000000002",
    p_booking_date: scenarioDate,
    p_sender_party_id: customer.id,
    p_receiver_party_id: lahoreRec.id,
    p_payer_party_id: customer.id,
    p_payer_role: "sender",
    p_origin: "Karachi",
    p_destination: "Lahore",
    p_goods_description: "85 Cartons Hardware Fittings",
    p_package_count: 85,
    p_weight_kg: 3100,
    p_sender_phone: customer.phone,
    p_receiver_phone: lahoreRec.phone,
    p_agreed_freight_paisa: 4000000,
  });
  if (errB) throw new Error(`Bilty B failed: ${errB.message}`);
  const biltyB = resB.booking as Booking;

  // Dispatch hired truck TKR-842 with Rs 75,000 hire carrying both bilties
  const { data: tripRes, error: tripErr } = await clerkAClient.rpc("dispatch_trip_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-000000000003",
    p_trip_date: scenarioDate,
    p_arrangement: "hired",
    p_truck_id: null,
    p_truck_number: "TKR-842",
    p_driver_name: "Ustad Akram Baloch",
    p_driver_phone: "0302-4455667",
    p_driver_party_id: null,
    p_truck_owner_party_id: truckOwner.id,
    p_route_origin: "Karachi",
    p_route_destination: "Multan / Lahore",
    p_agreed_hire_paisa: 7500000,
    p_commission_paisa: 0,
    p_commission_payer_party_id: null,
    p_notes: "Hired truck carrying Multan and Lahore consignments",
    p_booking_stops: [
      { booking_id: biltyA.id, stop_order: 1, stop_city: "Multan" },
      { booking_id: biltyB.id, stop_order: 2, stop_city: "Lahore" },
    ],
  });
  if (tripErr) throw new Error(`Dispatch failed: ${tripErr.message}`);
  const trip = tripRes.trip as Trip;

  // Receive Rs 30,000 cash from customer applied to Bilty A
  const cashReceiptKey = "aaaaaaaa-aaaa-4aaa-8aaa-000000000004";
  const { error: pay1Err } = await clerkAClient.rpc("record_payment_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: cashReceiptKey,
    p_payment_date: scenarioDate,
    p_direction: "receipt",
    p_method: "cash",
    p_purpose: "customer_freight",
    p_party_id: customer.id,
    p_trip_id: null,
    p_amount_paisa: 3000000,
    p_reference_no: null,
    p_notes: "Cash received for Bilty A",
    p_allocations: [{ booking_id: biltyA.id, amount_paisa: 3000000 }],
  });
  if (pay1Err) throw new Error(`Cash receipt failed: ${pay1Err.message}`);

  // Verify idempotent retry leaves balances unchanged!
  const { data: retryRes, error: retryErr } = await clerkAClient.rpc("record_payment_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: cashReceiptKey,
    p_payment_date: scenarioDate,
    p_direction: "receipt",
    p_method: "cash",
    p_purpose: "customer_freight",
    p_party_id: customer.id,
    p_trip_id: null,
    p_amount_paisa: 3000000,
    p_reference_no: null,
    p_notes: "Duplicate retry submission",
    p_allocations: [{ booking_id: biltyA.id, amount_paisa: 3000000 }],
  });
  if (retryErr) throw new Error(`Idempotent retry failed: ${retryErr.message}`);
  assert.equal(retryRes.replayed, true, "Repeated payment submission must be replayed");

  // Pay Rs 20,000 cash to truck owner
  const { error: pay2Err } = await clerkAClient.rpc("record_payment_atomic", {
    p_office_id: officeA.id,
    p_idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-000000000005",
    p_payment_date: scenarioDate,
    p_direction: "payout",
    p_method: "cash",
    p_purpose: "truck_hire_payment",
    p_party_id: truckOwner.id,
    p_trip_id: trip.id,
    p_amount_paisa: 2000000,
    p_reference_no: null,
    p_notes: "Cash hire advance to Malik Rashid",
    p_allocations: [],
  });
  if (pay2Err) throw new Error(`Truck owner payout failed: ${pay2Err.message}`);

  // Upload private delivery proof photo for Bilty A & deliver Bilty A only
  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
  );
  const photoPath = `${officeA.id}/${biltyA.id}/receipt-proof.png`;
  const { error: upErr } = await clerkAClient.storage
    .from("delivery-proofs")
    .upload(photoPath, tinyPng, { contentType: "image/png", upsert: true });
  if (upErr) throw new Error(`Delivery photo upload failed: ${upErr.message}`);

  const { error: delErr } = await clerkAClient.rpc("confirm_delivery_atomic", {
    p_office_id: officeA.id,
    p_booking_id: biltyA.id,
    p_receiver_name: "Muhammad Saleem (Multan Agro)",
    p_delivered_at: "2026-12-02T14:30:00+05:00",
    p_receipt_photo_path: photoPath,
    p_notes: "All 120 bags received in good condition",
  });
  if (delErr) throw new Error(`Delivery confirmation failed: ${delErr.message}`);

  // Assert Checkpoint 1 balances
  async function loadOfficeState() {
    const [b, t, tb, p, a, c] = await Promise.all([
      clerkAClient.from("bookings").select("*").eq("office_id", officeA.id),
      clerkAClient.from("trips").select("*").eq("office_id", officeA.id),
      clerkAClient.from("trip_bookings").select("*").eq("office_id", officeA.id),
      clerkAClient.from("payments").select("*").eq("office_id", officeA.id),
      clerkAClient.from("payment_allocations").select("*").eq("office_id", officeA.id),
      clerkAClient.from("cashbook_closings").select("*").eq("office_id", officeA.id),
    ]);
    return {
      bookings: (b.data ?? []) as Booking[],
      trips: (t.data ?? []) as Trip[],
      tripBookings: (tb.data ?? []) as TripBooking[],
      payments: (p.data ?? []) as Payment[],
      allocations: (a.data ?? []) as PaymentAllocation[],
      closings: (c.data ?? []) as CashbookClosing[],
    };
  }

  const cp1 = await loadOfficeState();
  const khata1 = computePartyKhata({ partyId: customer.id, ...cp1 });
  const owner1 = computeTruckOwnerDues({ truckOwnerPartyId: truckOwner.id, trips: cp1.trips, payments: cp1.payments });
  const cash1 = computeDailyCashbook({
    targetDate: scenarioDate,
    initialOpeningCashPaisa: 0,
    payments: cp1.payments,
    closings: cp1.closings,
  });

  assert.equal(khata1.balanceDuePaisa, 7000000, "Checkpoint 1: Customer must owe Rs 70,000");
  assert.equal(owner1.balanceDuePaisa, 5500000, "Checkpoint 1: Truck owner must be due Rs 55,000");
  assert.equal(cash1.expectedClosingPaisa, 1000000, "Checkpoint 1: Expected cash must be Rs 10,000");
  console.log("   Checkpoint 1 verified: Customer owes Rs 70,000 | Truck Owner due Rs 55,000 | Cash Rs 10,000");

  if (!pauseAtCheckpoint1) {
    // Checkpoint 2: Receive Rs 70,000 bank transfer; allocate Rs 30,000 to A and Rs 40,000 to B
    const { error: bankErr } = await clerkAClient.rpc("record_payment_atomic", {
      p_office_id: officeA.id,
      p_idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-000000000006",
      p_payment_date: scenarioDate,
      p_direction: "receipt",
      p_method: "bank_transfer",
      p_purpose: "customer_freight",
      p_party_id: customer.id,
      p_trip_id: null,
      p_amount_paisa: 7000000,
      p_reference_no: "MEEZAN-TXN-20261202",
      p_notes: "Bank settlement for Bilty A remainder & Bilty B",
      p_allocations: [
        { booking_id: biltyA.id, amount_paisa: 3000000 },
        { booking_id: biltyB.id, amount_paisa: 4000000 },
      ],
    });
    if (bankErr) throw new Error(`Bank transfer failed: ${bankErr.message}`);

    const cp2 = await loadOfficeState();
    const khata2 = computePartyKhata({ partyId: customer.id, ...cp2 });
    const cash2 = computeDailyCashbook({
      targetDate: scenarioDate,
      initialOpeningCashPaisa: 0,
      payments: cp2.payments,
      closings: cp2.closings,
    });
    const bA = cp2.bookings.find((x) => x.id === biltyA.id)!;
    const bB = cp2.bookings.find((x) => x.id === biltyB.id)!;
    assert.equal(computeBiltyBalance(bA, cp2.allocations).paymentStatus, "paid");
    assert.equal(computeBiltyBalance(bB, cp2.allocations).paymentStatus, "paid");
    assert.equal(bA.delivery_status, "delivered");
    assert.equal(bB.delivery_status, "in_transit", "Bilty B must remain in transit");
    assert.equal(khata2.balanceDuePaisa, 0, "Customer owes Rs 0");
    assert.equal(cash2.expectedClosingPaisa, 1000000, "Expected cash must remain Rs 10,000");
    console.log("   Checkpoint 2 verified: Both bilties paid | Bilty B still in_transit | Cash remains Rs 10,000");
  }

  // Verify Office B Clerk Isolation (cannot read/modify Office A bilties or access delivery photo)
  console.log("4. Verifying Office B Clerk cross-office RLS & Storage isolation...");
  const clerkBClient = await signInAs(USERS.clerkB.email);
  const { data: leakedBilties } = await clerkBClient
    .from("bookings")
    .select("*")
    .in("id", [biltyA.id, biltyB.id]);
  assert.equal(leakedBilties?.length ?? 0, 0, "Office B clerk must NOT read Office A bilties");

  const { data: updatedLeaked } = await clerkBClient
    .from("bookings")
    .update({ destination: "Hacked" })
    .eq("id", biltyA.id)
    .select("*");
  assert.equal(updatedLeaked?.length ?? 0, 0, "Office B clerk must NOT modify Office A bilty");

  const { data: signedLeak, error: storageErr } = await clerkBClient.storage
    .from("delivery-proofs")
    .createSignedUrl(photoPath, 60);
  assert.ok(storageErr || !signedLeak?.signedUrl, "Office B clerk must NOT access Office A delivery photo");

  console.log("   Isolation verified: Office B clerk blocked from Office A bilties & delivery photo!");
  console.log("\nDemo credentials (Password: DemoPassword123!):");
  console.log(`  Office A Owner : ${USERS.ownerA.email}`);
  console.log(`  Office A Clerk : ${USERS.clerkA.email}`);
  console.log(`  Office B Owner : ${USERS.ownerB.email}`);
  console.log(`  Office B Clerk : ${USERS.clerkB.email}`);
}

main().catch((err) => {
  console.error("Seed/Verification failed:", err);
  process.exit(1);
});
