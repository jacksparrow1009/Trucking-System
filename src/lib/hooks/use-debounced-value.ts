"use client";

import { useEffect, useState } from "react";

/**
 * Delays updating the returned value until `delayMs` milliseconds have passed
 * since the last change to `value`. Prevents firing API requests on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs = 500): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);

  return debounced;
}

/**
 * Pure helper deciding whether a debounced search string should trigger a live DB fetch:
 * - Empty string ("") is allowed when resetting from a previous search.
 * - Single-character queries ("b") stay local-only (0ms) so we don't scan the DB on 1 letter.
 * - 2+ characters trigger the live DB query once the user pauses typing.
 */
export function shouldQueryDatabaseForText(trimmedQuery: string, hadPreviousDbQuery: boolean): boolean {
  if (trimmedQuery.length >= 2) return true;
  if (trimmedQuery.length === 0 && hadPreviousDbQuery) return true;
  return false;
}
