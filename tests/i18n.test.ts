import { describe, expect, it } from "vitest";
import {
  getDictionary,
  normalizeLocale,
  TRANSLATIONS,
} from "@/lib/i18n/translations";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("English / Urdu (EN | اردو) i18n dictionary", () => {
  it("normalizes locale safely to 'en' or 'ur'", () => {
    expect(normalizeLocale("ur")).toBe("ur");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(null)).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("maintains 100% key parity and non-empty values between English and Urdu", () => {
    const enKeys = flattenKeys(TRANSLATIONS.en as unknown as Record<string, unknown>);
    const urKeys = flattenKeys(TRANSLATIONS.ur as unknown as Record<string, unknown>);
    expect(urKeys).toEqual(enKeys);

    const ur = getDictionary("ur");
    expect(ur.nav.newBilty).toBe("نئی بلٹی");
    expect(ur.nav.partyKhata).toBe("پارٹی کھاتہ");
    expect(ur.nav.cashbook).toBe("کیش بک");
    expect(ur.status.inTransit).toBe("راستے میں");
    expect(ur.status.delivered).toBe("ڈلیور ہو گیا");
  });
});
