export type StaffRole = "owner" | "clerk";
export type PartyType = "customer" | "truck_owner" | "driver" | "both";
export type PayerRole = "sender" | "receiver" | "other";
export type DeliveryStatus = "booked" | "in_transit" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid" | "commission_direct";
export type TripArrangement = "owned" | "hired" | "commission";
export type TripStatus = "dispatched" | "completed" | "cancelled";
export type PaymentDirection = "receipt" | "payout";
export type PaymentMethod = "cash" | "bank_transfer" | "cheque" | "digital";
export type PaymentPurpose =
  | "customer_freight"
  | "truck_hire_payment"
  | "commission_receipt"
  | "driver_advance"
  | "driver_advance_return"
  | "trip_expense_direct"
  | "office_expense"
  | "other";
export type ExpenseCategory =
  | "diesel"
  | "toll"
  | "driver_bhatta"
  | "repair"
  | "loading_unloading"
  | "police_challan"
  | "other";
export type ExpenseFundingSource = "driver_advance" | "office_direct";

export interface Organization {
  id: string;
  name: string;
  adda_location: string;
  phone: string | null;
  address: string | null;
  bilty_prefix: string;
  initial_opening_cash_paisa: number;
  label_config: Record<string, string>;
  created_at: string;
}

export interface OrganizationMembership {
  id: string;
  organization_id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: StaffRole;
  status: "active" | "disabled";
  created_at: string;
}

export interface Party {
  id: string;
  organization_id: string;
  name: string;
  party_type: PartyType;
  phone: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Truck {
  id: string;
  organization_id: string;
  registration_no: string;
  ownership_type: TripArrangement;
  owner_party_id: string | null;
  vehicle_type: string | null;
  default_driver_name: string | null;
  default_driver_phone: string | null;
  is_active: boolean;
}

export interface Booking {
  id: string;
  organization_id: string;
  bilty_number: string;
  booking_date: string;
  sender_party_id: string;
  receiver_party_id: string;
  payer_party_id: string;
  payer_role: PayerRole;
  origin: string;
  destination: string;
  goods_description: string;
  package_count: number;
  weight_kg: number | null;
  sender_phone: string | null;
  receiver_phone: string | null;
  agreed_freight_paisa: number;
  delivery_status: DeliveryStatus;
  notes: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  cancel_reason?: string | null;
  idempotency_key: string;
  created_by: string | null;
  created_at: string;
}

export interface Trip {
  id: string;
  organization_id: string;
  trip_number: string;
  trip_date: string;
  arrangement: TripArrangement;
  truck_id: string | null;
  truck_number: string;
  driver_name: string;
  driver_phone: string | null;
  driver_party_id: string | null;
  truck_owner_party_id: string | null;
  route_origin: string;
  route_destination: string;
  agreed_hire_paisa: number;
  commission_paisa: number;
  commission_payer_party_id: string | null;
  status: TripStatus;
  notes: string | null;
  idempotency_key: string;
  created_by: string | null;
  created_at: string;
}

export interface TripBooking {
  id: string;
  organization_id: string;
  trip_id: string;
  booking_id: string;
  stop_order: number;
  stop_city: string;
  is_active: boolean;
  assigned_at: string;
}

export interface DeliveryConfirmation {
  id: string;
  organization_id: string;
  booking_id: string;
  trip_id: string | null;
  receiver_name: string;
  delivered_at: string;
  receipt_photo_path: string | null;
  notes: string | null;
  confirmed_by: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  organization_id: string;
  receipt_number: string;
  payment_date: string;
  direction: PaymentDirection;
  method: PaymentMethod;
  purpose: PaymentPurpose;
  party_id: string | null;
  trip_id: string | null;
  amount_paisa: number;
  reference_no: string | null;
  notes: string | null;
  idempotency_key: string;
  is_reversal: boolean;
  reverses_payment_id: string | null;
  reversed_at: string | null;
  reversed_by: string | null;
  reversal_reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PaymentAllocation {
  id: string;
  organization_id: string;
  payment_id: string;
  booking_id: string;
  amount_paisa: number;
  allocated_by: string | null;
  allocated_at: string;
  is_reversed: boolean;
  reversed_at: string | null;
}

export interface TripExpense {
  id: string;
  organization_id: string;
  trip_id: string;
  expense_date: string;
  category: ExpenseCategory;
  description: string;
  amount_paisa: number;
  funding_source: ExpenseFundingSource;
  linked_payment_id: string | null;
  idempotency_key: string;
  is_reversed: boolean;
  reversed_at: string | null;
  reversed_by: string | null;
  reversal_reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CashbookClosing {
  id: string;
  organization_id: string;
  closing_date: string;
  opening_cash_paisa: number;
  cash_received_paisa: number;
  cash_paid_paisa: number;
  expected_closing_paisa: number;
  actual_count_paisa: number;
  difference_paisa: number;
  notes: string | null;
  closed_by: string | null;
  closed_at: string;
}
