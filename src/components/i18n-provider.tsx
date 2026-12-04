"use client";

import * as React from "react";
import { getDictionary, type Dictionary, type Locale } from "@/lib/i18n/translations";
import { getFormDictionary, type FormDictionary } from "@/lib/i18n/forms";

interface I18nContextValue {
  locale: Locale;
  isUrdu: boolean;
  t: Dictionary;
  f: FormDictionary;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: "en",
  isUrdu: false,
  t: getDictionary("en"),
  f: getFormDictionary("en"),
});

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      isUrdu: locale === "ur",
      t: getDictionary(locale),
      f: getFormDictionary(locale),
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
