import type {
  Booking,
  DeliveryStatus,
  Party,
  Payment,
  PaymentAllocation,
  PaymentDirection,
  PaymentMethod,
  PaymentPurpose,
  PaymentStatus,
  Trip,
  TripArrangement,
  TripBooking,
  TripStatus,
} from "@/lib/types";
import {
  computeBiltyBalance,
  computePaymentAllocationStatus,
  formatMethodLabel,
  formatPurposeLabel,
  getCommissionOnlyBookingIds,
} from "@/lib/ledger/engine";
import { buildBiltyWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

/**
 * Strips PostgREST `.or()` filter syntax tokens so user input can never break
 * `.ilike.%...%` queries (e.g. typing commas, parentheses, `%`, or `*`).
 */
export function sanitizePostgrestSearch(raw: string): string {
  return raw
    .trim()
    .replace(/[,()%*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Bilty Register Row ----------

export interface BiltyRegisterRow {
  id: string;
  bilty_number: string;
  booking_date: string;
  origin: string;
  destination: string;
  goods_description: string;
  package_count: number;
  agreed_freight_paisa: number;
  delivery_status: DeliveryStatus;
  sender_name: string;
  receiver_name: string;
  payer_party_id: string;
  payer_name: string;
  trip_id: string | null;
  trip_number: string | null;
  truck_number: string | null;
  allocated_paisa: number;
  balance_due_paisa: number;
  payment_status: PaymentStatus;
  is_commission_only: boolean;
  whatsapp_url: string;
}

export function buildBiltyRegisterRows(params: {
  bookings: Booking[];
  parties: Party[];
  trips: Trip[];
  tripBookings: TripBooking[];
  allocations: PaymentAllocation[];
  organizationName: string;
  organizationPhone: string | null;
}): BiltyRegisterRow[] {
  const {
    bookings,
    parties,
    trips,
    tripBookings,
    allocations,
    organizationName,
    organizationPhone,
  } = params;

  const partyById = new Map(parties.map((p) => [p.id, p]));
  const tripById = new Map(trips.map((t) => [t.id, t]));
  const activeTripByBookingId = new Map(
    tripBookings.map((tb) => [tb.booking_id, tripById.get(tb.trip_id) ?? null])
  );
  const commissionBookingIds = getCommissionOnlyBookingIds(trips, tripBookings);

  return bookings.map((b) => {
    const sender = partyById.get(b.sender_party_id);
    const receiver = partyById.get(b.receiver_party_id);
    const payer = partyById.get(b.payer_party_id);
    const trip = activeTripByBookingId.get(b.id) ?? null;
    const bal = computeBiltyBalance(b, allocations, commissionBookingIds);

    const whatsapp_url = buildWhatsAppUrl(
      buildBiltyWhatsAppMessage({
        organizationName,
        organizationPhone,
        biltyNumber: b.bilty_number,
        bookingDate: b.booking_date,
        senderName: sender?.name ?? "—",
        receiverName: receiver?.name ?? "—",
        origin: b.origin,
        destination: b.destination,
        packageCount: b.package_count,
        goodsDescription: b.goods_description,
        truckNumber: trip?.truck_number ?? null,
        driverName: trip?.driver_name ?? null,
        agreedFreightPaisa: bal.agreedFreightPaisa,
        balanceDuePaisa: bal.balanceDuePaisa,
        deliveryStatus: b.delivery_status,
        isCommissionOnly: bal.isCommissionOnly,
      }),
      b.sender_phone || sender?.phone || b.receiver_phone || receiver?.phone
    );

    return {
      id: b.id,
      bilty_number: b.bilty_number,
      booking_date: b.booking_date,
      origin: b.origin,
      destination: b.destination,
      goods_description: b.goods_description,
      package_count: b.package_count,
      agreed_freight_paisa: b.agreed_freight_paisa,
      delivery_status: b.delivery_status,
      sender_name: sender?.name ?? "—",
      receiver_name: receiver?.name ?? "—",
      payer_party_id: b.payer_party_id,
      payer_name: payer?.name ?? "—",
      trip_id: trip?.id ?? null,
      trip_number: trip?.trip_number ?? null,
      truck_number: trip?.truck_number ?? null,
      allocated_paisa: bal.allocatedPaisa,
      balance_due_paisa: bal.balanceDuePaisa,
      payment_status: bal.paymentStatus,
      is_commission_only: bal.isCommissionOnly,
      whatsapp_url,
    };
  });
}

export function matchesBiltyRow(
  row: BiltyRegisterRow,
  filters: { q: string; date: string; status: string; pay: string }
): boolean {
  if (filters.date && row.booking_date !== filters.date) return false;
  if (filters.status && row.delivery_status !== filters.status) return false;
  if (filters.pay === "due") {
    if (row.delivery_status === "cancelled") return false;
    if (row.is_commission_only || row.balance_due_paisa <= 0) return false;
  }

  const q = filters.q.trim().toLowerCase();
  if (!q) return true;

  return (
    row.bilty_number.toLowerCase().includes(q) ||
    row.origin.toLowerCase().includes(q) ||
    row.destination.toLowerCase().includes(q) ||
    row.goods_description.toLowerCase().includes(q) ||
    row.sender_name.toLowerCase().includes(q) ||
    row.receiver_name.toLowerCase().includes(q) ||
    row.payer_name.toLowerCase().includes(q) ||
    (row.truck_number?.toLowerCase().includes(q) ?? false) ||
    (row.trip_number?.toLowerCase().includes(q) ?? false)
  );
}

// ---------- Trip Register Row ----------

export interface TripRegisterRow {
  id: string;
  trip_number: string;
  trip_date: string;
  truck_number: string;
  driver_name: string;
  owner_name: string | null;
  arrangement: TripArrangement;
  route_origin: string;
  route_destination: string;
  agreed_hire_paisa: number;
  commission_paisa: number;
  status: TripStatus;
  total_stops: number;
  delivered_stops: number;
  in_transit_stops: number;
}

export function buildTripRegisterRows(params: {
  trips: Trip[];
  tripBookings: TripBooking[];
  bookings: Booking[];
  parties: Party[];
}): TripRegisterRow[] {
  const { trips, tripBookings, bookings, parties } = params;
  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const partyById = new Map(parties.map((p) => [p.id, p]));

  return trips.map((trip) => {
    const tbs = tripBookings.filter((x) => x.trip_id === trip.id);
    const deliveredStops = tbs.filter(
      (x) => bookingById.get(x.booking_id)?.delivery_status === "delivered"
    ).length;
    const owner = trip.truck_owner_party_id
      ? partyById.get(trip.truck_owner_party_id) ?? null
      : null;

    return {
      id: trip.id,
      trip_number: trip.trip_number,
      trip_date: trip.trip_date,
      truck_number: trip.truck_number,
      driver_name: trip.driver_name,
      owner_name: owner?.name ?? null,
      arrangement: trip.arrangement,
      route_origin: trip.route_origin,
      route_destination: trip.route_destination,
      agreed_hire_paisa: trip.agreed_hire_paisa,
      commission_paisa: trip.commission_paisa,
      status: trip.status,
      total_stops: tbs.length,
      delivered_stops: deliveredStops,
      in_transit_stops: Math.max(0, tbs.length - deliveredStops),
    };
  });
}

export function matchesTripRow(
  row: TripRegisterRow,
  filters: { q: string; status: string }
): boolean {
  if (filters.status && row.status !== filters.status) return false;
  const q = filters.q.trim().toLowerCase();
  if (!q) return true;

  return (
    row.trip_number.toLowerCase().includes(q) ||
    row.truck_number.toLowerCase().includes(q) ||
    row.driver_name.toLowerCase().includes(q) ||
    row.route_origin.toLowerCase().includes(q) ||
    row.route_destination.toLowerCase().includes(q) ||
    (row.owner_name?.toLowerCase().includes(q) ?? false)
  );
}

// ---------- Payment Register Row ----------

export interface PaymentRegisterRow {
  id: string;
  receipt_number: string;
  payment_date: string;
  direction: PaymentDirection;
  method: PaymentMethod;
  purpose: PaymentPurpose;
  amount_paisa: number;
  party_id: string | null;
  party_name: string | null;
  reference_no: string | null;
  notes: string | null;
  is_reversal: boolean;
  reversed_at: string | null;
  reversal_reason: string | null;
  allocated_paisa: number;
  unallocated_paisa: number;
}

export function buildPaymentRegisterRows(params: {
  payments: Payment[];
  allocations: PaymentAllocation[];
  parties: Party[];
}): PaymentRegisterRow[] {
  const { payments, allocations, parties } = params;
  const partyById = new Map(parties.map((p) => [p.id, p]));

  return payments.map((p) => {
    const party = p.party_id ? partyById.get(p.party_id) ?? null : null;
    const allocStatus = computePaymentAllocationStatus(p, allocations);

    return {
      id: p.id,
      receipt_number: p.receipt_number,
      payment_date: p.payment_date,
      direction: p.direction,
      method: p.method,
      purpose: p.purpose,
      amount_paisa: p.amount_paisa,
      party_id: p.party_id,
      party_name: party?.name ?? null,
      reference_no: p.reference_no,
      notes: p.notes,
      is_reversal: p.is_reversal,
      reversed_at: p.reversed_at,
      reversal_reason: p.reversal_reason,
      allocated_paisa: allocStatus.allocatedPaisa,
      unallocated_paisa: allocStatus.unallocatedPaisa,
    };
  });
}

export function matchesPaymentRow(
  row: PaymentRegisterRow,
  filters: { q: string; direction: string; date: string }
): boolean {
  if (filters.direction && row.direction !== filters.direction) return false;
  if (filters.date && row.payment_date !== filters.date) return false;
  const q = filters.q.trim().toLowerCase();
  if (!q) return true;

  return (
    row.receipt_number.toLowerCase().includes(q) ||
    (row.party_name?.toLowerCase().includes(q) ?? false) ||
    (row.reference_no?.toLowerCase().includes(q) ?? false) ||
    (row.notes?.toLowerCase().includes(q) ?? false) ||
    row.purpose.toLowerCase().includes(q) ||
    formatPurposeLabel(row.purpose).toLowerCase().includes(q) ||
    row.method.toLowerCase().includes(q) ||
    formatMethodLabel(row.method).toLowerCase().includes(q)
  );
}

// ---------- Global Search Types (Home Screen) ----------

export interface GlobalSearchBiltyItem {
  id: string;
  bilty_number: string;
  booking_date: string;
  origin: string;
  destination: string;
  sender_name: string;
  receiver_name: string;
  agreed_freight_paisa: number;
  delivery_status: DeliveryStatus;
  truck_number: string | null;
}

export interface GlobalSearchTripItem {
  id: string;
  trip_number: string;
  trip_date: string;
  truck_number: string;
  driver_name: string;
  route_origin: string;
  route_destination: string;
  status: TripStatus;
}

export interface GlobalSearchPartyItem {
  id: string;
  name: string;
  party_type: Party["party_type"];
  phone: string | null;
  city: string | null;
}

export interface GlobalSearchResults {
  bilties: GlobalSearchBiltyItem[];
  trips: GlobalSearchTripItem[];
  parties: GlobalSearchPartyItem[];
}
