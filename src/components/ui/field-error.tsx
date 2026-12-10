"use client";

import { AlertCircle } from "lucide-react";
import { parsePkrToPaisa } from "@/lib/format";

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function fieldErrorClass(hasError?: string | boolean | null): string {
  return hasError
    ? "border-red-500 focus-visible:border-red-600 focus-visible:ring-red-200 hover:border-red-500"
    : "";
}

export function focusFirstInvalidField(
  errors: Record<string, string | undefined>,
  fieldIdMap?: Record<string, string>
) {
  const firstKey = Object.keys(errors).find((k) => Boolean(errors[k]));
  if (!firstKey || typeof document === "undefined") return;
  const targetId = fieldIdMap?.[firstKey] ?? firstKey;
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if ("focus" in el && typeof (el as HTMLElement).focus === "function") {
      (el as HTMLElement).focus();
    }
  }
}

export function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isValidUuidFormat(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function tryParsePkr(value: string): { ok: true; paisa: number } | { ok: false } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false };
  try {
    const paisa = parsePkrToPaisa(trimmed);
    if (!Number.isInteger(paisa) || paisa < 0) return { ok: false };
    return { ok: true, paisa };
  } catch {
    return { ok: false };
  }
}
