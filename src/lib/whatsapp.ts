import { formatDateKarachi, formatPkr } from "@/lib/format";

/**
 * Normalize Pakistani phone numbers to international WhatsApp format without "+".
 * Examples:
 * - "0300-5551100" -> "923005551100"
 * - "+92 300 5551100" -> "923005551100"
 * - "00923005551100" -> "923005551100"
 */
export function normalizePakistanWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("0092") && digits.length >= 14) {
    return digits.slice(2);
  }
  if (digits.startsWith("92") && digits.length >= 12) {
    return digits;
  }
  if (digits.startsWith("03") && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith("3") && digits.length === 10) {
    return `92${digits}`;
  }
  return digits.length >= 10 ? digits : null;
}

export function buildWhatsAppUrl(message: string, phone?: string | null): string {
  const normalized = normalizePakistanWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildBiltyWhatsAppMessage(params: {
  organizationName: string;
  organizationPhone?: string | null;
  biltyNumber: string;
  bookingDate: string;
  senderName: string;
  receiverName: string;
  origin: string;
  destination: string;
  packageCount: number;
  goodsDescription: string;
  truckNumber?: string | null;
  driverName?: string | null;
  agreedFreightPaisa: number;
  balanceDuePaisa: number;
  deliveryStatus: string;
  isCommissionOnly?: boolean;
}): string {
  const lines = [
    `*${params.organizationName}*`,
    `Bilty No: *${params.biltyNumber}* (${formatDateKarachi(params.bookingDate)})`,
    `Route: ${params.origin} -> ${params.destination}`,
    `Sender: ${params.senderName}`,
    `Receiver: ${params.receiverName}`,
    `Maal: ${params.packageCount} pkg — ${params.goodsDescription}`,
    `Gaari: ${params.truckNumber ? `${params.truckNumber}${params.driverName ? ` (${params.driverName})` : ""}` : "Pending dispatch"}`,
    `Status: ${params.deliveryStatus.replace("_", " ").toUpperCase()}`,
    params.isCommissionOnly
      ? `Freight: ${formatPkr(params.agreedFreightPaisa)} (Payable directly to truck owner)`
      : `Freight: ${formatPkr(params.agreedFreightPaisa)} | Balance Due: *${formatPkr(params.balanceDuePaisa)}*`,
  ];
  if (params.organizationPhone) {
    lines.push(`Contact: ${params.organizationPhone}`);
  }
  return lines.join("\n");
}

export function buildKhataWhatsAppMessage(params: {
  organizationName: string;
  organizationPhone?: string | null;
  partyName: string;
  asOfDate: string;
  totalBilledPaisa: number;
  totalReceivedPaisa: number;
  balanceDuePaisa: number;
}): string {
  const lines = [
    `*${params.organizationName}* — Party Khata Summary`,
    `Party: *${params.partyName}*`,
    `Date: ${formatDateKarachi(params.asOfDate)}`,
    `Total Billed: ${formatPkr(params.totalBilledPaisa)}`,
    `Total Received: ${formatPkr(params.totalReceivedPaisa)}`,
    `Current Balance Due: *${formatPkr(params.balanceDuePaisa)}*`,
  ];
  if (params.organizationPhone) {
    lines.push(`Please contact ${params.organizationPhone} for statement details.`);
  }
  return lines.join("\n");
}
