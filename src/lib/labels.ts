/**
 * Configurable local Maripur Truck Adda document wording & print labels.
 * Offices can override any of these via `offices.label_config` in Settings
 * without code changes after pilot feedback from transporters.
 */

export interface OfficeLabels {
  bilty: string;
  bilties: string;
  biltyNumber: string;
  gaariNumber: string;
  partyKhata: string;
  truckOwnerDues: string;
  cashbook: string;
  freightLabel: string;
  senderLabel: string;
  receiverLabel: string;
  payerLabel: string;
  packagesLabel: string;
  goodsLabel: string;
  printHeaderNote: string;
  printFooterNote: string;
}

export const DEFAULT_LABELS: OfficeLabels = {
  bilty: "Bilty",
  bilties: "Bilties",
  biltyNumber: "Bilty No.",
  gaariNumber: "Gaari Number",
  partyKhata: "Party Khata",
  truckOwnerDues: "Truck Owner Dues",
  cashbook: "Cashbook",
  freightLabel: "Agreed Freight (Kiraya)",
  senderLabel: "Sender (Bhejne Wala)",
  receiverLabel: "Receiver (Wasool Karne Wala)",
  payerLabel: "Freight Payer",
  packagesLabel: "Packages (Nag / Adad)",
  goodsLabel: "Goods Description (Maal)",
  printHeaderNote: "Goods Receipt / Transport Bilty — Maripur Truck Adda, Karachi",
  printFooterNote: "Goods carried at owner's risk. Please present this Bilty at delivery.",
};

export function resolveOfficeLabels(custom?: Partial<OfficeLabels> | Record<string, unknown> | null): OfficeLabels {
  if (!custom || typeof custom !== "object") return DEFAULT_LABELS;
  const result: OfficeLabels = { ...DEFAULT_LABELS };
  for (const key of Object.keys(DEFAULT_LABELS) as (keyof OfficeLabels)[]) {
    const val = (custom as Record<string, unknown>)[key];
    if (typeof val === "string" && val.trim().length > 0) {
      result[key] = val.trim();
    }
  }
  return result;
}
