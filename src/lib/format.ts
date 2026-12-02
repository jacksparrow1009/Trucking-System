/**
 * Money, date, and Karachi timezone formatting helpers.
 * All monetary amounts are stored and computed in integer paisa (1 PKR = 100 paisa).
 */

export const KARACHI_TIMEZONE = "Asia/Karachi";

/**
 * Parse a user-entered PKR string (e.g. "60,000", "60000.50", "1500") into exact integer paisa.
 * Avoids floating-point rounding bugs.
 */
export function parsePkrToPaisa(input: string | number): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error("Invalid PKR amount");
    return Math.round(input * 100);
  }
  const cleaned = input.replace(/,/g, "").replace(/^Rs\.?\s*/i, "").trim();
  if (!cleaned) return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Invalid PKR amount: "${input}"`);
  }
  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [rupeesPart, paisaPart = ""] = unsigned.split(".");
  const rupees = Number.parseInt(rupeesPart, 10);
  const paisa = Number.parseInt(paisaPart.padEnd(2, "0"), 10);
  const total = rupees * 100 + paisa;
  return negative ? -total : total;
}

/**
 * Format integer paisa as readable PKR, e.g. 6000000 -> "Rs 60,000", 6000050 -> "Rs 60,000.50".
 */
export function formatPkr(paisa: number, options?: { showSign?: boolean }): string {
  const safePaisa = Math.trunc(paisa || 0);
  const isNegative = safePaisa < 0;
  const absPaisa = Math.abs(safePaisa);
  const rupees = Math.floor(absPaisa / 100);
  const remPaisa = absPaisa % 100;

  const formattedRupees = new Intl.NumberFormat("en-PK").format(rupees);
  const decimalPart = remPaisa > 0 ? `.${String(remPaisa).padStart(2, "0")}` : "";

  if (isNegative) return `-Rs ${formattedRupees}${decimalPart}`;
  if (options?.showSign && safePaisa > 0) return `+Rs ${formattedRupees}${decimalPart}`;
  return `Rs ${formattedRupees}${decimalPart}`;
}

/**
 * Convert paisa to plain editable rupee string (e.g. 6000000 -> "60000").
 */
export function paisaToInputString(paisa: number): string {
  if (!paisa) return "";
  const abs = Math.abs(Math.trunc(paisa));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const sign = paisa < 0 ? "-" : "";
  return rem === 0 ? `${sign}${rupees}` : `${sign}${rupees}.${String(rem).padStart(2, "0")}`;
}

/**
 * Today's YYYY-MM-DD date string in Asia/Karachi time.
 */
export function todayKarachiDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KARACHI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * Format a YYYY-MM-DD date or ISO timestamp as readable date: "02 Dec 2026".
 */
export function formatDateKarachi(input: string | Date | null | undefined): string {
  if (!input) return "—";
  let dateObj: Date;
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split("-").map(Number);
    dateObj = new Date(Date.UTC(y, m - 1, d, 7, 0, 0)); // midday Karachi
  } else {
    dateObj = typeof input === "string" ? new Date(input) : input;
  }
  if (Number.isNaN(dateObj.getTime())) return String(input);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: KARACHI_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(dateObj);

  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${day} ${month} ${year}`;
}

/**
 * Format ISO timestamp in Asia/Karachi time, e.g. "02 Dec 2026, 03:45 pm".
 */
export function formatDateTimeKarachi(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const dateObj = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(dateObj.getTime())) return String(input);

  const dateStr = formatDateKarachi(dateObj);
  const timeStr = new Intl.DateTimeFormat("en-US", {
    timeZone: KARACHI_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dateObj);

  return `${dateStr}, ${timeStr}`;
}
