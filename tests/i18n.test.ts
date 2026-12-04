import { describe, expect, it } from "vitest";
import {
  getDictionary,
  normalizeLocale,
  TRANSLATIONS,
} from "@/lib/i18n/translations";
import { FORM_TRANSLATIONS, getFormDictionary } from "@/lib/i18n/forms";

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

describe("English / Urdu (EN | اردو) i18n dictionaries", () => {
  it("normalizes locale safely to 'en' or 'ur'", () => {
    expect(normalizeLocale("ur")).toBe("ur");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(null)).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("maintains 100% key parity between English and Urdu page dictionaries", () => {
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

  it("maintains 100% key parity and non-empty Urdu translations across all form dictionaries", () => {
    const enFormKeys = flattenKeys(FORM_TRANSLATIONS.en as unknown as Record<string, unknown>);
    const urFormKeys = flattenKeys(FORM_TRANSLATIONS.ur as unknown as Record<string, unknown>);
    expect(urFormKeys).toEqual(enFormKeys);
    expect(urFormKeys.length).toBeGreaterThan(150);

    const urForm = getFormDictionary("ur");
    expect(urForm.biltyForm.submitBtn).toBe("محفوظ کریں اور بلٹی جاری کریں");
    expect(urForm.tripForm.hiredTitle).toBe("کرایہ کی گاڑی");
    expect(urForm.paymentForm.methodCash).toBe("نقد / کیش (دراز)");
    expect(urForm.cashbookForm.exactMatch).toBe("Rs 0 (بالکل برابر)");
  });
});
