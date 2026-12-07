import { z } from "zod";
import { parsePkrToPaisa } from "@/lib/format";

export const uuidSchema = z.string().uuid("Invalid identifier");
export const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const pkrAmountSchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    try {
      const paisa = parsePkrToPaisa(val);
      if (!Number.isInteger(paisa) || paisa < 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Amount must be a non-negative PKR value" });
        return z.NEVER;
      }
      return paisa;
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid PKR amount (up to 2 decimals)" });
      return z.NEVER;
    }
  });

export const positivePkrAmountSchema = pkrAmountSchema.refine((v) => v > 0, {
  message: "Amount must be greater than Rs 0",
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required").max(120),
  adda_location: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  bilty_prefix: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .regex(/^[A-Za-z0-9-]+$/, "Prefix can only contain letters, numbers, and hyphens")
    .default("BLT"),
  initial_opening_cash: pkrAmountSchema.default(0),
  owner_name: z.string().trim().min(2, "Your name is required").max(100),
});

export const createPartySchema = z.object({
  name: z.string().trim().min(2, "Party name is required").max(140),
  party_type: z.enum(["customer", "truck_owner", "driver", "both"]).default("customer"),
  phone: z.string().trim().max(40).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  notes: z.string().trim().max(400).optional().default(""),
});

export const createBiltySchema = z.object({
  idempotency_key: uuidSchema,
  booking_date: dateStringSchema,
  sender_party_id: uuidSchema,
  receiver_party_id: uuidSchema,
  payer_role: z.enum(["sender", "receiver", "other"]),
  payer_party_id: uuidSchema,
  origin: z.string().trim().min(2, "Origin is required").max(100),
  destination: z.string().trim().min(2, "Destination is required").max(100),
  goods_description: z.string().trim().min(2, "Description of goods is required").max(240),
  package_count: z.coerce.number().int().positive("Package count must be at least 1"),
  weight_kg: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    }),
  sender_phone: z.string().trim().max(40).optional().default(""),
  receiver_phone: z.string().trim().max(40).optional().default(""),
  agreed_freight_paisa: pkrAmountSchema,
  notes: z.string().trim().max(500).optional().default(""),
});

export const dispatchTripSchema = z
  .object({
    idempotency_key: uuidSchema,
    trip_date: dateStringSchema,
    arrangement: z.enum(["owned", "hired", "commission"]),
    truck_id: uuidSchema.nullable().optional().default(null),
    truck_number: z.string().trim().min(2, "Gaari number is required").max(40),
    driver_name: z.string().trim().min(2, "Driver name is required").max(100),
    driver_phone: z.string().trim().max(40).optional().default(""),
    driver_party_id: uuidSchema.nullable().optional().default(null),
    truck_owner_party_id: uuidSchema.nullable().optional().default(null),
    route_origin: z.string().trim().min(2, "Origin is required").max(100),
    route_destination: z.string().trim().min(2, "Destination is required").max(160),
    agreed_hire_paisa: pkrAmountSchema.default(0),
    commission_paisa: pkrAmountSchema.default(0),
    commission_payer_party_id: uuidSchema.nullable().optional().default(null),
    notes: z.string().trim().max(500).optional().default(""),
    booking_stops: z
      .array(
        z.object({
          booking_id: uuidSchema,
          stop_order: z.coerce.number().int().positive(),
          stop_city: z.string().trim().min(1).max(100),
        })
      )
      .min(1, "Select at least one bilty to dispatch"),
  })
  .superRefine((val, ctx) => {
    if (val.arrangement === "hired" && !val.truck_owner_party_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_owner_party_id"],
        message: "Select the truck owner for a hired truck",
      });
    }
    if (val.arrangement === "commission" && val.commission_paisa <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["commission_paisa"],
        message: "Enter the agreed organization commission amount",
      });
    }
  });

export const confirmDeliverySchema = z.object({
  booking_id: uuidSchema,
  receiver_name: z.string().trim().min(2, "Receiver name is required").max(120),
  delivered_at: z.string().min(1, "Delivery time is required"),
  receipt_photo_path: z.string().trim().max(400).nullable().optional().default(null),
  notes: z.string().trim().max(500).optional().default(""),
});

export const recordPaymentSchema = z.object({
  idempotency_key: uuidSchema,
  payment_date: dateStringSchema,
  direction: z.enum(["receipt", "payout"]),
  method: z.enum(["cash", "bank_transfer", "cheque", "digital"]),
  purpose: z.enum([
    "customer_freight",
    "truck_hire_payment",
    "commission_receipt",
    "driver_advance",
    "driver_advance_return",
    "trip_expense_direct",
    "office_expense",
    "other",
  ]),
  party_id: uuidSchema.nullable().optional().default(null),
  trip_id: uuidSchema.nullable().optional().default(null),
  amount_paisa: positivePkrAmountSchema,
  reference_no: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  allocations: z
    .array(
      z.object({
        booking_id: uuidSchema,
        amount_paisa: positivePkrAmountSchema,
      })
    )
    .optional()
    .default([]),
});

export const allocatePaymentSchema = z.object({
  payment_id: uuidSchema,
  allocations: z
    .array(
      z.object({
        booking_id: uuidSchema,
        amount_paisa: positivePkrAmountSchema,
      })
    )
    .min(1, "Add at least one bilty allocation"),
});

export const reversePaymentSchema = z.object({
  payment_id: uuidSchema,
  reason: z.string().trim().min(3, "Enter a clear reversal reason").max(300),
});

export const recordTripExpenseSchema = z.object({
  idempotency_key: uuidSchema,
  trip_id: uuidSchema,
  expense_date: dateStringSchema,
  category: z.enum([
    "diesel",
    "toll",
    "driver_bhatta",
    "repair",
    "loading_unloading",
    "police_challan",
    "other",
  ]),
  description: z.string().trim().min(2, "Expense description is required").max(200),
  amount_paisa: positivePkrAmountSchema,
  funding_source: z.enum(["driver_advance", "office_direct"]),
  method: z.enum(["cash", "bank_transfer", "cheque", "digital"]).default("cash"),
});

export const closeCashbookSchema = z.object({
  closing_date: dateStringSchema,
  actual_count_paisa: pkrAmountSchema,
  notes: z.string().trim().max(500).optional().default(""),
});

export const inviteStaffSchema = z.object({
  full_name: z.string().trim().min(2, "Staff name is required").max(100),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(40, "Phone number is too long"),
  email: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((val) => val === "" || z.string().email().safeParse(val).success, {
      message: "Enter a valid email address or leave it blank",
    }),
  role: z.enum(["owner", "clerk"]),
});

export const updateOrganizationLabelsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  adda_location: z.string().trim().max(160),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  bilty_prefix: z.string().trim().min(1).max(10),
  label_config: z.record(z.string(), z.string()),
});

export const updatePartySchema = createPartySchema.extend({
  id: uuidSchema,
});

export const createTruckSchema = z.object({
  registration_no: z.string().trim().min(2, "Gaari number is required").max(40),
  ownership_type: z.enum(["owned", "hired", "commission"]).default("hired"),
  owner_party_id: uuidSchema.nullable().optional().default(null),
  vehicle_type: z.string().trim().max(80).optional().default(""),
  default_driver_name: z.string().trim().max(100).optional().default(""),
  default_driver_phone: z.string().trim().max(40).optional().default(""),
});

export const updateTruckSchema = createTruckSchema.extend({
  id: uuidSchema,
  is_active: z.boolean().optional(),
});

export const cancelBiltySchema = z.object({
  booking_id: uuidSchema,
  reason: z.string().trim().min(3, "Enter a clear cancellation reason").max(300),
});

export const removeTripBookingSchema = z.object({
  trip_id: uuidSchema,
  booking_id: uuidSchema,
});
