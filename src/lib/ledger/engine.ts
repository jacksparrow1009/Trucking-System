/**
 * Pure, deterministic financial calculation engine for Maripur Truck Adda TMS.
 * All amounts are exact integer paisa (1 PKR = 100 paisa).
 *
 * Used across server pages, API routes, CSV exports, and Vitest acceptance tests
 * so every screen and report reconciles to the exact rupee.
 */

import type {
  Booking,
  CashbookClosing,
  Payment,
  PaymentAllocation,
  PaymentStatus,
  Trip,
  TripBooking,
  TripExpense,
} from "@/lib/types";

export interface BiltyBalanceSummary {
  bookingId: string;
  biltyNumber: string;
  agreedFreightPaisa: number;
  allocatedPaisa: number;
  balanceDuePaisa: number;
  paymentStatus: PaymentStatus;
  isCommissionOnly: boolean;
}

export interface PaymentAllocationStatus {
  paymentId: string;
  amountPaisa: number;
  allocatedPaisa: number;
  unallocatedPaisa: number;
  isReversed: boolean;
}

export interface KhataEntry {
  id: string;
  date: string;
  sortKey: string;
  type: "bilty_charge" | "commission_charge" | "payment_receipt" | "payment_reversal";
  reference: string;
  description: string;
  debitPaisa: number; // increases what party owes office
  creditPaisa: number; // decreases what party owes office
  runningBalancePaisa: number;
  method?: string;
  unallocatedPaisa?: number;
  isReversed?: boolean;
}

export interface PartyKhataSummary {
  partyId: string;
  totalBilledPaisa: number;
  totalReceivedPaisa: number;
  totalAllocatedPaisa: number;
  unallocatedOnAccountPaisa: number;
  balanceDuePaisa: number; // positive = party owes office; negative = office holds party credit/advance
  entries: KhataEntry[];
}

export interface TruckOwnerLedgerEntry {
  id: string;
  date: string;
  sortKey: string;
  type: "hire_agreed" | "hire_paid" | "hire_reversal";
  reference: string;
  description: string;
  creditPaisa: number; // increases what office owes truck owner
  debitPaisa: number; // decreases what office owes truck owner
  runningBalanceDuePaisa: number;
  method?: string;
}

export interface TruckOwnerDuesSummary {
  truckOwnerPartyId: string;
  totalAgreedHirePaisa: number;
  totalPaidPaisa: number;
  balanceDuePaisa: number; // positive = office still owes truck owner
  entries: TruckOwnerLedgerEntry[];
}

export interface OwnedTripSettlementSummary {
  tripId: string;
  driverAdvancesIssuedPaisa: number;
  expensesFromAdvancePaisa: number;
  expensesPaidDirectPaisa: number;
  driverCashReturnedPaisa: number;
  /**
   * Remaining cash in driver's hand:
   * advancesIssued - expensesFromAdvance - cashReturned.
   * Positive means driver still owes cash/receipts back; negative means office owes reimbursement to driver.
   */
  driverAdvanceOutstandingPaisa: number;
  /**
   * True operating trip expense (NEVER double-counts the advance + its settlement):
   * expensesFromAdvance + expensesPaidDirect.
   */
  totalOperatingExpensesPaisa: number;
  /**
   * Net cash outflow from office drawer/bank for this trip so far:
   * advancesIssued - cashReturned + expensesPaidDirect.
   */
  netCashOutflowPaisa: number;
}

export interface DailyCashbookSummary {
  date: string;
  openingCashPaisa: number;
  cashReceivedPaisa: number;
  cashPaidPaisa: number;
  expectedClosingPaisa: number;
  nonCashReceivedPaisa: number;
  nonCashPaidPaisa: number;
  cashTransactions: Payment[];
  nonCashTransactions: Payment[];
}

/**
 * Determine which booking IDs are carried on commission-only trips.
 * On commission-only trips, the customer pays the truck owner directly,
 * so the booking freight does NOT enter the office's customer receivables.
 */
export function getCommissionOnlyBookingIds(trips: Trip[], tripBookings: TripBooking[]): Set<string> {
  const commissionTripIds = new Set(
    trips.filter((t) => t.arrangement === "commission" && t.status !== "cancelled").map((t) => t.id)
  );
  const bookingIds = new Set<string>();
  for (const tb of tripBookings) {
    if (tb.is_active && commissionTripIds.has(tb.trip_id)) {
      bookingIds.add(tb.booking_id);
    }
  }
  return bookingIds;
}

/**
 * Compute paid / due / status for a single booking.
 */
export function computeBiltyBalance(
  booking: Booking,
  allocations: PaymentAllocation[],
  commissionOnlyBookingIds?: Set<string>
): BiltyBalanceSummary {
  const isCommissionOnly = commissionOnlyBookingIds?.has(booking.id) ?? false;
  if (isCommissionOnly) {
    return {
      bookingId: booking.id,
      biltyNumber: booking.bilty_number,
      agreedFreightPaisa: booking.agreed_freight_paisa,
      allocatedPaisa: 0,
      balanceDuePaisa: 0,
      paymentStatus: "commission_direct",
      isCommissionOnly: true,
    };
  }

  const allocatedPaisa = allocations
    .filter((a) => a.booking_id === booking.id && !a.is_reversed)
    .reduce((sum, a) => sum + a.amount_paisa, 0);

  const balanceDuePaisa = Math.max(0, booking.agreed_freight_paisa - allocatedPaisa);
  let paymentStatus: PaymentStatus = "unpaid";
  if (booking.agreed_freight_paisa === 0 || balanceDuePaisa === 0) {
    paymentStatus = "paid";
  } else if (allocatedPaisa > 0) {
    paymentStatus = "partial";
  }

  return {
    bookingId: booking.id,
    biltyNumber: booking.bilty_number,
    agreedFreightPaisa: booking.agreed_freight_paisa,
    allocatedPaisa,
    balanceDuePaisa,
    paymentStatus,
    isCommissionOnly: false,
  };
}

/**
 * Compute allocated vs unallocated (on-account) portion of a payment receipt.
 */
export function computePaymentAllocationStatus(
  payment: Payment,
  allocations: PaymentAllocation[]
): PaymentAllocationStatus {
  const isReversed = payment.is_reversal || payment.reversed_at !== null;
  if (isReversed) {
    return {
      paymentId: payment.id,
      amountPaisa: payment.amount_paisa,
      allocatedPaisa: 0,
      unallocatedPaisa: 0,
      isReversed: true,
    };
  }

  const allocatedPaisa = allocations
    .filter((a) => a.payment_id === payment.id && !a.is_reversed)
    .reduce((sum, a) => sum + a.amount_paisa, 0);

  return {
    paymentId: payment.id,
    amountPaisa: payment.amount_paisa,
    allocatedPaisa,
    unallocatedPaisa: Math.max(0, payment.amount_paisa - allocatedPaisa),
    isReversed: false,
  };
}

/**
 * Validate new allocations before writing (mirrors database trigger rules).
 */
export function validateAllocations(params: {
  payment: Payment;
  existingAllocations: PaymentAllocation[];
  bookingsById: Map<string, Booking>;
  newAllocations: Array<{ bookingId: string; amountPaisa: number }>;
  commissionOnlyBookingIds?: Set<string>;
}): { ok: true } | { ok: false; error: string } {
  const { payment, existingAllocations, bookingsById, newAllocations, commissionOnlyBookingIds } = params;

  if (payment.direction !== "receipt" || payment.purpose !== "customer_freight") {
    return { ok: false, error: "Only customer freight receipts can be allocated to bilties." };
  }
  if (payment.is_reversal || payment.reversed_at) {
    return { ok: false, error: "Reversed receipts cannot be allocated." };
  }

  const alreadyAllocatedOnPayment = existingAllocations
    .filter((a) => a.payment_id === payment.id && !a.is_reversed)
    .reduce((s, a) => s + a.amount_paisa, 0);

  let addedToPayment = 0;
  const addedPerBooking = new Map<string, number>();

  for (const item of newAllocations) {
    if (item.amountPaisa <= 0 || !Number.isInteger(item.amountPaisa)) {
      return { ok: false, error: "Allocation amount must be a positive integer paisa value." };
    }
    const booking = bookingsById.get(item.bookingId);
    if (!booking) {
      return { ok: false, error: `Bilty ${item.bookingId} was not found in this organization.` };
    }
    if (booking.organization_id !== payment.organization_id) {
      return { ok: false, error: "Cross-organization allocation is forbidden." };
    }
    if (booking.delivery_status === "cancelled") {
      return { ok: false, error: `Cannot allocate to cancelled bilty ${booking.bilty_number}.` };
    }
    if (commissionOnlyBookingIds?.has(booking.id)) {
      return {
        ok: false,
        error: `Bilty ${booking.bilty_number} is on a commission-only trip where the customer pays the truck owner directly.`,
      };
    }

    addedToPayment += item.amountPaisa;
    addedPerBooking.set(item.bookingId, (addedPerBooking.get(item.bookingId) ?? 0) + item.amountPaisa);
  }

  if (alreadyAllocatedOnPayment + addedToPayment > payment.amount_paisa) {
    return { ok: false, error: "Over-allocation: allocated total exceeds the receipt amount." };
  }

  for (const [bookingId, added] of addedPerBooking.entries()) {
    const booking = bookingsById.get(bookingId)!;
    const alreadyOnBooking = existingAllocations
      .filter((a) => a.booking_id === bookingId && !a.is_reversed)
      .reduce((s, a) => s + a.amount_paisa, 0);

    if (alreadyOnBooking + added > booking.agreed_freight_paisa) {
      return {
        ok: false,
        error: `Over-allocation on ${booking.bilty_number}: total exceeds agreed freight.`,
      };
    }
  }

  return { ok: true };
}

/**
 * Compute Customer Party Khata statement with dated entries and running balance.
 * Includes:
 * - Freight billed on non-cancelled, non-commission-only bilties where this party is payer
 * - Commission billed on commission-only trips where this party is commission_payer_party_id
 * - Customer freight & commission receipts (including unallocated on-account money!)
 * - Linked reversal entries (preserving full posted history)
 */
export function computePartyKhata(params: {
  partyId: string;
  bookings: Booking[];
  trips: Trip[];
  tripBookings: TripBooking[];
  payments: Payment[];
  allocations: PaymentAllocation[];
}): PartyKhataSummary {
  const { partyId, bookings, trips, tripBookings, payments, allocations } = params;
  const commissionOnlyBookingIds = getCommissionOnlyBookingIds(trips, tripBookings);

  const rawEntries: Array<Omit<KhataEntry, "runningBalancePaisa">> = [];
  let totalBilledPaisa = 0;
  let totalReceivedPaisa = 0;
  let totalAllocatedPaisa = 0;
  let unallocatedOnAccountPaisa = 0;

  // 1. Bilty freight charges (excluding cancelled and commission-only bilties)
  for (const b of bookings) {
    if (b.payer_party_id !== partyId) continue;
    if (b.delivery_status === "cancelled") continue;
    if (commissionOnlyBookingIds.has(b.id)) continue;

    totalBilledPaisa += b.agreed_freight_paisa;
    rawEntries.push({
      id: `booking-${b.id}`,
      date: b.booking_date,
      sortKey: `${b.booking_date}|01|${b.created_at}|${b.id}`,
      type: "bilty_charge",
      reference: b.bilty_number,
      description: `${b.origin} → ${b.destination} (${b.package_count} pkg, ${b.goods_description})`,
      debitPaisa: b.agreed_freight_paisa,
      creditPaisa: 0,
    });
  }

  // 2. Commission-only trip charges where this party owes the office commission
  for (const t of trips) {
    if (t.arrangement !== "commission" || t.status === "cancelled") continue;
    if (t.commission_payer_party_id !== partyId || t.commission_paisa <= 0) continue;

    totalBilledPaisa += t.commission_paisa;
    rawEntries.push({
      id: `comm-${t.id}`,
      date: t.trip_date,
      sortKey: `${t.trip_date}|02|${t.created_at}|${t.id}`,
      type: "commission_charge",
      reference: t.trip_number,
      description: `Commission on ${t.truck_number} (${t.route_origin} → ${t.route_destination})`,
      debitPaisa: t.commission_paisa,
      creditPaisa: 0,
    });
  }

  // 3. Receipts and linked reversals for customer_freight & commission_receipt
  for (const p of payments) {
    if (p.party_id !== partyId) continue;
    if (p.purpose !== "customer_freight" && p.purpose !== "commission_receipt") continue;

    if (!p.is_reversal && p.direction === "receipt") {
      const allocStatus = computePaymentAllocationStatus(p, allocations);
      // Add to totals regardless of reversed_at because the linked reversal row subtracts it cleanly!
      totalReceivedPaisa += p.amount_paisa;
      if (!p.reversed_at && p.purpose === "customer_freight") {
        totalAllocatedPaisa += allocStatus.allocatedPaisa;
        unallocatedOnAccountPaisa += allocStatus.unallocatedPaisa;
      }

      rawEntries.push({
        id: `pay-${p.id}`,
        date: p.payment_date,
        sortKey: `${p.payment_date}|03|${p.created_at}|${p.id}`,
        type: "payment_receipt",
        reference: p.receipt_number,
        description:
          p.purpose === "commission_receipt"
            ? `Commission received (${formatMethodLabel(p.method)})${p.reference_no ? ` · Ref ${p.reference_no}` : ""}`
            : `Freight receipt (${formatMethodLabel(p.method)})${p.reference_no ? ` · Ref ${p.reference_no}` : ""}`,
        debitPaisa: 0,
        creditPaisa: p.amount_paisa,
        method: p.method,
        unallocatedPaisa: p.purpose === "customer_freight" ? allocStatus.unallocatedPaisa : 0,
        isReversed: p.reversed_at !== null,
      });
    } else if (p.is_reversal) {
      totalReceivedPaisa -= p.amount_paisa;
      rawEntries.push({
        id: `rev-${p.id}`,
        date: p.payment_date,
        sortKey: `${p.payment_date}|04|${p.created_at}|${p.id}`,
        type: "payment_reversal",
        reference: p.receipt_number,
        description: p.notes ?? `Reversal (${p.reversal_reason ?? "correction"})`,
        debitPaisa: p.amount_paisa,
        creditPaisa: 0,
        method: p.method,
        isReversed: true,
      });
    }
  }

  rawEntries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let running = 0;
  const entries: KhataEntry[] = rawEntries.map((e) => {
    running += e.debitPaisa - e.creditPaisa;
    return {
      ...e,
      runningBalancePaisa: running,
    };
  });

  return {
    partyId,
    totalBilledPaisa,
    totalReceivedPaisa,
    totalAllocatedPaisa,
    unallocatedOnAccountPaisa,
    balanceDuePaisa: totalBilledPaisa - totalReceivedPaisa,
    entries,
  };
}

/**
 * Compute Truck Owner Dues separately from Customer Khata.
 * Positive balanceDuePaisa means the transport office still owes the truck owner.
 */
export function computeTruckOwnerDues(params: {
  truckOwnerPartyId: string;
  trips: Trip[];
  payments: Payment[];
}): TruckOwnerDuesSummary {
  const { truckOwnerPartyId, trips, payments } = params;
  const rawEntries: Array<Omit<TruckOwnerLedgerEntry, "runningBalanceDuePaisa">> = [];
  let totalAgreedHirePaisa = 0;
  let totalPaidPaisa = 0;

  for (const t of trips) {
    if (t.arrangement !== "hired" || t.status === "cancelled") continue;
    if (t.truck_owner_party_id !== truckOwnerPartyId) continue;

    totalAgreedHirePaisa += t.agreed_hire_paisa;
    rawEntries.push({
      id: `hire-${t.id}`,
      date: t.trip_date,
      sortKey: `${t.trip_date}|01|${t.created_at}|${t.id}`,
      type: "hire_agreed",
      reference: t.trip_number,
      description: `Hired Gaari ${t.truck_number} (${t.route_origin} → ${t.route_destination})`,
      creditPaisa: t.agreed_hire_paisa,
      debitPaisa: 0,
    });
  }

  for (const p of payments) {
    if (p.party_id !== truckOwnerPartyId) continue;
    if (p.purpose !== "truck_hire_payment") continue;

    if (!p.is_reversal && p.direction === "payout") {
      totalPaidPaisa += p.amount_paisa;
      rawEntries.push({
        id: `hirepay-${p.id}`,
        date: p.payment_date,
        sortKey: `${p.payment_date}|02|${p.created_at}|${p.id}`,
        type: "hire_paid",
        reference: p.receipt_number,
        description: `Hire payment (${formatMethodLabel(p.method)})${p.reference_no ? ` · Ref ${p.reference_no}` : ""}`,
        creditPaisa: 0,
        debitPaisa: p.amount_paisa,
        method: p.method,
      });
    } else if (p.is_reversal) {
      totalPaidPaisa -= p.amount_paisa;
      rawEntries.push({
        id: `hirerev-${p.id}`,
        date: p.payment_date,
        sortKey: `${p.payment_date}|03|${p.created_at}|${p.id}`,
        type: "hire_reversal",
        reference: p.receipt_number,
        description: p.notes ?? `Hire payment reversal`,
        creditPaisa: p.amount_paisa,
        debitPaisa: 0,
        method: p.method,
      });
    }
  }

  rawEntries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let running = 0;
  const entries: TruckOwnerLedgerEntry[] = rawEntries.map((e) => {
    running += e.creditPaisa - e.debitPaisa;
    return {
      ...e,
      runningBalanceDuePaisa: running,
    };
  });

  return {
    truckOwnerPartyId,
    totalAgreedHirePaisa,
    totalPaidPaisa,
    balanceDuePaisa: totalAgreedHirePaisa - totalPaidPaisa,
    entries,
  };
}

/**
 * Compute Owned-Truck Driver Advance & Trip Expense reconciliation.
 * Guarantees we NEVER count both the driver's cash advance AND its expense settlement as expenses.
 */
export function computeOwnedTripSettlement(params: {
  tripId: string;
  payments: Payment[];
  expenses: TripExpense[];
}): OwnedTripSettlementSummary {
  const { tripId, payments, expenses } = params;

  let driverAdvancesIssuedPaisa = 0;
  let driverCashReturnedPaisa = 0;

  for (const p of payments) {
    if (p.trip_id !== tripId) continue;
    if (p.purpose === "driver_advance") {
      if (!p.is_reversal && p.direction === "payout") driverAdvancesIssuedPaisa += p.amount_paisa;
      if (p.is_reversal) driverAdvancesIssuedPaisa -= p.amount_paisa;
    } else if (p.purpose === "driver_advance_return") {
      if (!p.is_reversal && p.direction === "receipt") driverCashReturnedPaisa += p.amount_paisa;
      if (p.is_reversal) driverCashReturnedPaisa -= p.amount_paisa;
    }
  }

  let expensesFromAdvancePaisa = 0;
  let expensesPaidDirectPaisa = 0;
  for (const e of expenses) {
    if (e.trip_id !== tripId || e.is_reversed) continue;
    if (e.funding_source === "driver_advance") {
      expensesFromAdvancePaisa += e.amount_paisa;
    } else {
      expensesPaidDirectPaisa += e.amount_paisa;
    }
  }

  const driverAdvanceOutstandingPaisa =
    driverAdvancesIssuedPaisa - expensesFromAdvancePaisa - driverCashReturnedPaisa;
  const totalOperatingExpensesPaisa = expensesFromAdvancePaisa + expensesPaidDirectPaisa;
  const netCashOutflowPaisa =
    driverAdvancesIssuedPaisa - driverCashReturnedPaisa + expensesPaidDirectPaisa;

  return {
    tripId,
    driverAdvancesIssuedPaisa,
    expensesFromAdvancePaisa,
    expensesPaidDirectPaisa,
    driverCashReturnedPaisa,
    driverAdvanceOutstandingPaisa,
    totalOperatingExpensesPaisa,
    netCashOutflowPaisa,
  };
}

/**
 * Compute Daily Cashbook for a specific Asia/Karachi date (`YYYY-MM-DD`).
 *
 * Opening cash is determined by:
 * 1. Most recent closed day before `targetDate` -> its `actual_count_paisa` + any cash net movements
 *    occurring strictly between that closing date and `targetDate`.
 * 2. If no prior closing exists -> `initialOpeningCashPaisa` + all net cash movements strictly before `targetDate`.
 *
 * Non-cash payments (bank_transfer, cheque, digital) NEVER affect the cash drawer totals.
 */
export function computeDailyCashbook(params: {
  targetDate: string;
  initialOpeningCashPaisa: number;
  payments: Payment[];
  closings: CashbookClosing[];
}): DailyCashbookSummary {
  const { targetDate, initialOpeningCashPaisa, payments, closings } = params;

  const priorClosings = closings
    .filter((c) => c.closing_date < targetDate)
    .sort((a, b) => b.closing_date.localeCompare(a.closing_date));

  const lastClosing = priorClosings[0] ?? null;
  let openingCashPaisa = lastClosing ? lastClosing.actual_count_paisa : initialOpeningCashPaisa;
  const startExclusiveDate = lastClosing ? lastClosing.closing_date : null;

  // Carry forward any cash movements strictly before targetDate (and after lastClosing if one exists)
  for (const p of payments) {
    if (p.method !== "cash") continue;
    if (p.payment_date >= targetDate) continue;
    if (startExclusiveDate && p.payment_date <= startExclusiveDate) continue;

    if (p.direction === "receipt") {
      openingCashPaisa += p.amount_paisa;
    } else {
      openingCashPaisa -= p.amount_paisa;
    }
  }

  const dayPayments = payments
    .filter((p) => p.payment_date === targetDate)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const cashTransactions: Payment[] = [];
  const nonCashTransactions: Payment[] = [];
  let cashReceivedPaisa = 0;
  let cashPaidPaisa = 0;
  let nonCashReceivedPaisa = 0;
  let nonCashPaidPaisa = 0;

  for (const p of dayPayments) {
    if (p.method === "cash") {
      cashTransactions.push(p);
      if (p.direction === "receipt") {
        cashReceivedPaisa += p.amount_paisa;
      } else {
        cashPaidPaisa += p.amount_paisa;
      }
    } else {
      nonCashTransactions.push(p);
      if (p.direction === "receipt") {
        nonCashReceivedPaisa += p.amount_paisa;
      } else {
        nonCashPaidPaisa += p.amount_paisa;
      }
    }
  }

  const expectedClosingPaisa = openingCashPaisa + cashReceivedPaisa - cashPaidPaisa;

  return {
    date: targetDate,
    openingCashPaisa,
    cashReceivedPaisa,
    cashPaidPaisa,
    expectedClosingPaisa,
    nonCashReceivedPaisa,
    nonCashPaidPaisa,
    cashTransactions,
    nonCashTransactions,
  };
}

export function formatMethodLabel(method: string): string {
  switch (method) {
    case "cash":
      return "Cash";
    case "bank_transfer":
      return "Bank Transfer";
    case "cheque":
      return "Cheque";
    case "digital":
      return "JazzCash / EasyPaisa";
    default:
      return method;
  }
}

export function formatPurposeLabel(purpose: string): string {
  switch (purpose) {
    case "customer_freight":
      return "Customer Freight";
    case "truck_hire_payment":
      return "Truck Owner Hire";
    case "commission_receipt":
      return "Commission Receipt";
    case "driver_advance":
      return "Driver Advance";
    case "driver_advance_return":
      return "Driver Advance Returned";
    case "trip_expense_direct":
      return "Direct Trip Expense";
    case "office_expense":
      return "Adda / Organization Expense";
    default:
      return "Other";
  }
}
