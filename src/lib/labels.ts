/**
 * Configurable local Maripur Truck Adda document wording & print labels.
 * Organizations can override any of these via `organizations.label_config` in Settings
 * without code changes after pilot feedback from transporters.
 */

export interface OrganizationLabels {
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

export const DEFAULT_LABELS: OrganizationLabels = {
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

export function resolveOrganizationLabels(
  custom?: Partial<OrganizationLabels> | Record<string, unknown> | null
): OrganizationLabels {
  if (!custom || typeof custom !== "object") return DEFAULT_LABELS;
  const result: OrganizationLabels = { ...DEFAULT_LABELS };
  for (const key of Object.keys(DEFAULT_LABELS) as (keyof OrganizationLabels)[]) {
    const val = (custom as Record<string, unknown>)[key];
    if (typeof val === "string" && val.trim().length > 0) {
      result[key] = val.trim();
    }
  }
  return result;
}
