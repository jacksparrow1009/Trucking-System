import { describe, expect, it } from "vitest";
import {
  formatDateKarachi,
  formatPkr,
  parsePkrToPaisa,
} from "@/lib/format";
import {
  computeBiltyBalance,
  computeDailyCashbook,
  computeOwnedTripSettlement,
  computePartyKhata,
  computePaymentAllocationStatus,
  computeTruckOwnerDues,
  getCommissionOnlyBookingIds,
  validateAllocations,
} from "@/lib/ledger/engine";
import type {
  Booking,
  CashbookClosing,
  Payment,
  PaymentAllocation,
  Trip,
  TripBooking,
  TripExpense,
} from "@/lib/types";

const ORG_A = "11111111-1111-4111-8111-111111111101";
const CUSTOMER_ID = "11111111-1111-4111-8111-000000000011";
const MULTAN_REC_ID = "11111111-1111-4111-8111-000000000012";
const LAHORE_REC_ID = "11111111-1111-4111-8111-000000000013";
const TRUCK_OWNER_ID = "11111111-1111-4111-8111-000000000014";

function makeBooking(overrides: Partial<Booking> & { id: string; bilty_number: string }): Booking {
  return {
    organization_id: ORG_A,
    booking_date: "2026-12-02",
    sender_party_id: CUSTOMER_ID,
    receiver_party_id: MULTAN_REC_ID,
    payer_party_id: CUSTOMER_ID,
    payer_role: "sender",
    origin: "Karachi",
    destination: "Multan",
    goods_description: "General Goods",
    package_count: 50,
    weight_kg: 2000,
    sender_phone: null,
    receiver_phone: null,
    agreed_freight_paisa: 6000000,
    delivery_status: "booked",
    notes: null,
    idempotency_key: `key-${overrides.id}`,
    created_by: "clerk-a",
    created_at: "2026-12-02T09:00:00+05:00",
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> & { id: string; receipt_number: string }): Payment {
  return {
    organization_id: ORG_A,
    payment_date: "2026-12-02",
    direction: "receipt",
    method: "cash",
    purpose: "customer_freight",
    party_id: CUSTOMER_ID,
    trip_id: null,
    amount_paisa: 3000000,
    reference_no: null,
    notes: null,
    idempotency_key: `ikey-${overrides.id}`,
    is_reversal: false,
    reverses_payment_id: null,
    reversed_at: null,
    reversed_by: null,
    reversal_reason: null,
    created_by: "clerk-a",
    created_at: "2026-12-02T11:00:00+05:00",
    ...overrides,
  };
}

describe("PKR paisa arithmetic & Karachi formatting", () => {
  it("converts exact PKR strings to integer paisa without float drift", () => {
    expect(parsePkrToPaisa("60,000")).toBe(6000000);
    expect(parsePkrToPaisa("Rs 40,000.50")).toBe(4000050);
    expect(parsePkrToPaisa("19.99")).toBe(1999);
    expect(formatPkr(6000000)).toBe("Rs 60,000");
    expect(formatPkr(7000050)).toBe("Rs 70,000.50");
    expect(formatPkr(-500000)).toBe("-Rs 5,000");
  });

  it("formats readable Karachi dates such as 02 Dec 2026", () => {
    expect(formatDateKarachi("2026-12-02")).toBe("02 Dec 2026");
  });
});

describe("Maripur Truck Adda Acceptance Scenario (Office A)", () => {
  it("reconciles Checkpoint 1 and Checkpoint 2 to the exact rupee and handles idempotent retry", () => {
    // Setup: Office A starts with Rs 0 opening cash
    const initialOpeningCashPaisa = 0;

    // Two bookings on one hired truck from Karachi:
    // Bilty A -> Multan Rs 60,000; Bilty B -> Lahore Rs 40,000; same customer pays both
    const biltyA = makeBooking({
      id: "bilty-a",
      bilty_number: "BLT-00001",
      destination: "Multan",
      receiver_party_id: MULTAN_REC_ID,
      agreed_freight_paisa: parsePkrToPaisa("60000"),
      delivery_status: "delivered", // Delivered at Checkpoint 1
      created_at: "2026-12-02T09:00:00+05:00",
    });

    const biltyB = makeBooking({
      id: "bilty-b",
      bilty_number: "BLT-00002",
      destination: "Lahore",
      receiver_party_id: LAHORE_REC_ID,
      agreed_freight_paisa: parsePkrToPaisa("40000"),
      delivery_status: "in_transit", // Stays open & in transit!
      created_at: "2026-12-02T09:10:00+05:00",
    });

    // Hired truck TKR-842 with Rs 75,000 agreed hire
    const trip1: Trip = {
      id: "trip-1",
      organization_id: ORG_A,
      trip_number: "TRP-00001",
      trip_date: "2026-12-02",
      arrangement: "hired",
      truck_id: null,
      truck_number: "TKR-842",
      driver_name: "Ustad Akram",
      driver_phone: null,
      driver_party_id: null,
      truck_owner_party_id: TRUCK_OWNER_ID,
      route_origin: "Karachi",
      route_destination: "Multan / Lahore",
      agreed_hire_paisa: parsePkrToPaisa("75000"),
      commission_paisa: 0,
      commission_payer_party_id: null,
      status: "dispatched",
      notes: null,
      idempotency_key: "trip-key-1",
      created_by: "clerk-a",
      created_at: "2026-12-02T10:00:00+05:00",
    };

    const tripBookings: TripBooking[] = [
      {
        id: "tb-1",
        organization_id: ORG_A,
        trip_id: trip1.id,
        booking_id: biltyA.id,
        stop_order: 1,
        stop_city: "Multan",
        is_active: true,
        assigned_at: "2026-12-02T10:00:00+05:00",
      },
      {
        id: "tb-2",
        organization_id: ORG_A,
        trip_id: trip1.id,
        booking_id: biltyB.id,
        stop_order: 2,
        stop_city: "Lahore",
        is_active: true,
        assigned_at: "2026-12-02T10:00:00+05:00",
      },
    ];

    // Idempotent payment store simulator (enforces UNIQUE(office_id, idempotency_key))
    const payments: Payment[] = [];
    const allocations: PaymentAllocation[] = [];
    const seenPaymentKeys = new Set<string>();

    function postPaymentIdempotent(
      payment: Payment,
      newAllocs: Array<{ bookingId: string; amountPaisa: number }>
    ): { replayed: boolean } {
      const compositeKey = `${payment.organization_id}:${payment.idempotency_key}`;
      if (seenPaymentKeys.has(compositeKey)) {
        return { replayed: true };
      }
      if (newAllocs.length > 0) {
        const validation = validateAllocations({
          payment,
          existingAllocations: allocations,
          bookingsById: new Map([
            [biltyA.id, biltyA],
            [biltyB.id, biltyB],
          ]),
          newAllocations: newAllocs,
        });
        expect(validation.ok).toBe(true);
      }
      seenPaymentKeys.add(compositeKey);
      payments.push(payment);
      newAllocs.forEach((a, idx) => {
        allocations.push({
          id: `alloc-${payment.id}-${idx}`,
          organization_id: payment.organization_id,
          payment_id: payment.id,
          booking_id: a.bookingId,
          amount_paisa: a.amountPaisa,
          allocated_by: "clerk-a",
          allocated_at: payment.created_at,
          is_reversed: false,
          reversed_at: null,
        });
      });
      return { replayed: false };
    }

    // Receive Rs 30,000 cash from customer applied to Bilty A
    const cashIn = makePayment({
      id: "pay-1",
      receipt_number: "RCP-00001",
      direction: "receipt",
      method: "cash",
      purpose: "customer_freight",
      party_id: CUSTOMER_ID,
      amount_paisa: parsePkrToPaisa("30000"),
      idempotency_key: "idem-cash-30k",
      created_at: "2026-12-02T11:00:00+05:00",
    });
    expect(postPaymentIdempotent(cashIn, [{ bookingId: biltyA.id, amountPaisa: 3000000 }]).replayed).toBe(false);

    // Retry the exact same submission after a poor connection -> MUST be replayed & leave balances unchanged
    expect(postPaymentIdempotent(cashIn, [{ bookingId: biltyA.id, amountPaisa: 3000000 }]).replayed).toBe(true);
    expect(payments.length).toBe(1);

    // Pay Rs 20,000 cash to truck owner
    const cashOut = makePayment({
      id: "pay-2",
      receipt_number: "PAY-00001",
      direction: "payout",
      method: "cash",
      purpose: "truck_hire_payment",
      party_id: TRUCK_OWNER_ID,
      trip_id: trip1.id,
      amount_paisa: parsePkrToPaisa("20000"),
      idempotency_key: "idem-hire-20k",
      created_at: "2026-12-02T12:00:00+05:00",
    });
    expect(postPaymentIdempotent(cashOut, []).replayed).toBe(false);

    // === CHECKPOINT 1 ASSERTIONS ===
    const khataCp1 = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [biltyA, biltyB],
      trips: [trip1],
      tripBookings,
      payments,
      allocations,
    });
    const truckOwnerCp1 = computeTruckOwnerDues({
      truckOwnerPartyId: TRUCK_OWNER_ID,
      trips: [trip1],
      payments,
    });
    const cashbookCp1 = computeDailyCashbook({
      targetDate: "2026-12-02",
      initialOpeningCashPaisa,
      payments,
      closings: [],
    });

    expect(khataCp1.balanceDuePaisa).toBe(7000000); // Rs 70,000
    expect(truckOwnerCp1.balanceDuePaisa).toBe(5500000); // Rs 55,000
    expect(cashbookCp1.expectedClosingPaisa).toBe(1000000); // Rs 10,000
    expect(computeBiltyBalance(biltyA, allocations).paymentStatus).toBe("partial");
    expect(computeBiltyBalance(biltyB, allocations).paymentStatus).toBe("unpaid");

    // === CHECKPOINT 2: Receive one bank transfer of Rs 70,000; allocate Rs 30,000 to A and Rs 40,000 to B ===
    const bankIn = makePayment({
      id: "pay-3",
      receipt_number: "RCP-00002",
      direction: "receipt",
      method: "bank_transfer",
      purpose: "customer_freight",
      party_id: CUSTOMER_ID,
      amount_paisa: parsePkrToPaisa("70000"),
      reference_no: "MEEZAN-70K",
      idempotency_key: "idem-bank-70k",
      created_at: "2026-12-02T16:00:00+05:00",
    });
    expect(
      postPaymentIdempotent(bankIn, [
        { bookingId: biltyA.id, amountPaisa: 3000000 },
        { bookingId: biltyB.id, amountPaisa: 4000000 },
      ]).replayed
    ).toBe(false);

    // Retry bank transfer submission -> must NOT double-count!
    expect(
      postPaymentIdempotent(bankIn, [
        { bookingId: biltyA.id, amountPaisa: 3000000 },
        { bookingId: biltyB.id, amountPaisa: 4000000 },
      ]).replayed
    ).toBe(true);

    const balA2 = computeBiltyBalance(biltyA, allocations);
    const balB2 = computeBiltyBalance(biltyB, allocations);
    const khataCp2 = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [biltyA, biltyB],
      trips: [trip1],
      tripBookings,
      payments,
      allocations,
    });
    const cashbookCp2 = computeDailyCashbook({
      targetDate: "2026-12-02",
      initialOpeningCashPaisa,
      payments,
      closings: [],
    });

    expect(balA2.paymentStatus).toBe("paid");
    expect(balA2.balanceDuePaisa).toBe(0);
    expect(balB2.paymentStatus).toBe("paid");
    expect(balB2.balanceDuePaisa).toBe(0);
    expect(biltyB.delivery_status).toBe("in_transit"); // Delivery & payment are independent!
    expect(khataCp2.balanceDuePaisa).toBe(0);
    expect(cashbookCp2.expectedClosingPaisa).toBe(1000000); // Bank transfer stays out of drawer!
    expect(cashbookCp2.nonCashReceivedPaisa).toBe(7000000);
  });
});

describe("On-account receipts, over-allocation prevention & linked reversals", () => {
  it("tracks unallocated on-account money, prevents over-allocation, and avoids double counting on later allocation", () => {
    const b1 = makeBooking({ id: "b1", bilty_number: "BLT-00010", agreed_freight_paisa: 5000000 });
    const receipt = makePayment({
      id: "p-on-acct",
      receipt_number: "RCP-00010",
      amount_paisa: 5000000,
    });

    // Initially received on account (0 allocations)
    const khataBefore = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [b1],
      trips: [],
      tripBookings: [],
      payments: [receipt],
      allocations: [],
    });
    expect(khataBefore.balanceDuePaisa).toBe(0);
    expect(khataBefore.unallocatedOnAccountPaisa).toBe(5000000);

    // Attempt over-allocation (> receipt amount) -> rejected
    const overReceipt = validateAllocations({
      payment: receipt,
      existingAllocations: [],
      bookingsById: new Map([[b1.id, b1]]),
      newAllocations: [{ bookingId: b1.id, amountPaisa: 6000000 }],
    });
    expect(overReceipt.ok).toBe(false);

    // Allocate Rs 50,000 later -> original receipt stays visible, party balance stays Rs 0 (NO double counting!)
    const allocLater: PaymentAllocation[] = [
      {
        id: "al-1",
        organization_id: ORG_A,
        payment_id: receipt.id,
        booking_id: b1.id,
        amount_paisa: 5000000,
        allocated_by: "clerk-a",
        allocated_at: "2026-12-03T10:00:00+05:00",
        is_reversed: false,
        reversed_at: null,
      },
    ];
    const khataAfter = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [b1],
      trips: [],
      tripBookings: [],
      payments: [receipt],
      allocations: allocLater,
    });
    expect(khataAfter.balanceDuePaisa).toBe(0);
    expect(khataAfter.unallocatedOnAccountPaisa).toBe(0);
    expect(computePaymentAllocationStatus(receipt, allocLater).allocatedPaisa).toBe(5000000);
    expect(computeBiltyBalance(b1, allocLater).paymentStatus).toBe("paid");
  });

  it("preserves original receipt and restores bilty balance when Owner posts a linked reversal", () => {
    const b1 = makeBooking({ id: "b1", bilty_number: "BLT-00011", agreed_freight_paisa: 4000000 });
    const orig = makePayment({
      id: "p-orig",
      receipt_number: "RCP-00011",
      amount_paisa: 2500000,
      reversed_at: "2026-12-02T15:00:00+05:00",
      reversed_by: "owner-a",
      reversal_reason: "Entered wrong amount",
    });
    const rev = makePayment({
      id: "p-rev",
      receipt_number: "REV-00012",
      direction: "payout",
      amount_paisa: 2500000,
      is_reversal: true,
      reverses_payment_id: orig.id,
      reversal_reason: "Entered wrong amount",
      created_at: "2026-12-02T15:00:00+05:00",
    });
    const reversedAlloc: PaymentAllocation = {
      id: "al-rev",
      organization_id: ORG_A,
      payment_id: orig.id,
      booking_id: b1.id,
      amount_paisa: 2500000,
      allocated_by: "clerk-a",
      allocated_at: "2026-12-02T11:00:00+05:00",
      is_reversed: true,
      reversed_at: "2026-12-02T15:00:00+05:00",
    };

    const khata = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [b1],
      trips: [],
      tripBookings: [],
      payments: [orig, rev],
      allocations: [reversedAlloc],
    });
    const cash = computeDailyCashbook({
      targetDate: "2026-12-02",
      initialOpeningCashPaisa: 0,
      payments: [orig, rev],
      closings: [],
    });

    // Both original and reversal remain visible in Khata; net balance restored to full Rs 40,000; cash net Rs 0
    expect(khata.entries.length).toBe(3);
    expect(khata.balanceDuePaisa).toBe(4000000);
    expect(computeBiltyBalance(b1, [reversedAlloc]).paymentStatus).toBe("unpaid");
    expect(cash.expectedClosingPaisa).toBe(0);
  });
});

describe("Owned-truck driver advances & Commission-only accounting", () => {
  it("settles driver cash advance via expenses + returned cash WITHOUT double counting", () => {
    const tripId = "owned-trip-1";
    const payments: Payment[] = [
      // Give driver Rs 15,000 cash advance
      makePayment({
        id: "adv-1",
        receipt_number: "PAY-00100",
        direction: "payout",
        method: "cash",
        purpose: "driver_advance",
        trip_id: tripId,
        amount_paisa: 1500000,
      }),
      // Driver returns Rs 3,000 unused cash
      makePayment({
        id: "ret-1",
        receipt_number: "RCP-00101",
        direction: "receipt",
        method: "cash",
        purpose: "driver_advance_return",
        trip_id: tripId,
        amount_paisa: 300000,
      }),
    ];

    const expenses: TripExpense[] = [
      {
        id: "exp-1",
        organization_id: ORG_A,
        trip_id: tripId,
        expense_date: "2026-12-02",
        category: "diesel",
        description: "PSO Moro Diesel",
        amount_paisa: 1000000, // Rs 10,000 from advance
        funding_source: "driver_advance",
        linked_payment_id: null,
        idempotency_key: "exp-k-1",
        is_reversed: false,
        reversed_at: null,
        reversed_by: null,
        reversal_reason: null,
        created_by: "clerk-a",
        created_at: "2026-12-02T14:00:00+05:00",
      },
      {
        id: "exp-2",
        organization_id: ORG_A,
        trip_id: tripId,
        expense_date: "2026-12-02",
        category: "toll",
        description: "M9 Toll",
        amount_paisa: 200000, // Rs 2,000 from advance
        funding_source: "driver_advance",
        linked_payment_id: null,
        idempotency_key: "exp-k-2",
        is_reversed: false,
        reversed_at: null,
        reversed_by: null,
        reversal_reason: null,
        created_by: "clerk-a",
        created_at: "2026-12-02T14:30:00+05:00",
      },
    ];

    const settlement = computeOwnedTripSettlement({ tripId, payments, expenses });
    const cash = computeDailyCashbook({
      targetDate: "2026-12-02",
      initialOpeningCashPaisa: 2000000, // Rs 20,000 opening cash
      payments,
      closings: [],
    });

    expect(settlement.driverAdvanceOutstandingPaisa).toBe(0); // 15k - 12k - 3k = 0
    expect(settlement.totalOperatingExpensesPaisa).toBe(1200000); // Rs 12,000 (NOT Rs 27,000!)
    expect(settlement.netCashOutflowPaisa).toBe(1200000);
    expect(cash.expectedClosingPaisa).toBe(800000); // 20k - 15k + 3k = 8k
  });

  it("records only office commission in accounts for a commission-only trip", () => {
    const bilty = makeBooking({
      id: "comm-b1",
      bilty_number: "BLT-00050",
      agreed_freight_paisa: 8000000, // Rs 80,000 paid directly by customer to truck owner
    });
    const commTrip: Trip = {
      id: "comm-t1",
      organization_id: ORG_A,
      trip_number: "TRP-00050",
      trip_date: "2026-12-02",
      arrangement: "commission",
      truck_id: null,
      truck_number: "QTA-991",
      driver_name: "Gul Khan",
      driver_phone: null,
      driver_party_id: null,
      truck_owner_party_id: null,
      route_origin: "Karachi",
      route_destination: "Quetta",
      agreed_hire_paisa: 0,
      commission_paisa: 500000, // Rs 5,000 commission only
      commission_payer_party_id: CUSTOMER_ID,
      status: "dispatched",
      notes: null,
      idempotency_key: "comm-k-1",
      created_by: "clerk-a",
      created_at: "2026-12-02T10:00:00+05:00",
    };
    const tbs: TripBooking[] = [
      {
        id: "ctb-1",
        organization_id: ORG_A,
        trip_id: commTrip.id,
        booking_id: bilty.id,
        stop_order: 1,
        stop_city: "Quetta",
        is_active: true,
        assigned_at: "2026-12-02T10:00:00+05:00",
      },
    ];

    const commIds = getCommissionOnlyBookingIds([commTrip], tbs);
    const biltyBal = computeBiltyBalance(bilty, [], commIds);
    const khata = computePartyKhata({
      partyId: CUSTOMER_ID,
      bookings: [bilty],
      trips: [commTrip],
      tripBookings: tbs,
      payments: [],
      allocations: [],
    });

    expect(biltyBal.paymentStatus).toBe("commission_direct");
    expect(biltyBal.balanceDuePaisa).toBe(0);
    // Customer owes ONLY Rs 5,000 commission to the office, NOT Rs 80,000 freight!
    expect(khata.totalBilledPaisa).toBe(500000);
    expect(khata.balanceDuePaisa).toBe(500000);
  });

  it("carries previous day actual closing cash forward to next day opening cash", () => {
    const closings: CashbookClosing[] = [
      {
        id: "close-1",
        organization_id: ORG_A,
        closing_date: "2026-12-01",
        opening_cash_paisa: 0,
        cash_received_paisa: 1000000,
        cash_paid_paisa: 0,
        expected_closing_paisa: 1000000,
        actual_count_paisa: 950000, // Rs 500 shortage counted on Dec 1
        difference_paisa: -50000,
        notes: "Short by Rs 500",
        closed_by: "clerk-a",
        closed_at: "2026-12-01T21:00:00+05:00",
      },
    ];
    const nextDay = computeDailyCashbook({
      targetDate: "2026-12-02",
      initialOpeningCashPaisa: 0,
      payments: [],
      closings,
    });
    expect(nextDay.openingCashPaisa).toBe(950000);
    expect(nextDay.expectedClosingPaisa).toBe(950000);
  });
});
