"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import type { Locale } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

export function LanguageToggle({
  locale,
  compact = false,
  variant = "light",
}: {
  locale: Locale;
  compact?: boolean;
  variant?: "light" | "dark";
}) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  async function switchTo(next: Locale) {
    if (next === locale || switching) return;
    setSwitching(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      // Update document lang immediately for snappy feel before server refresh; keep LTR layout
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
        document.documentElement.dir = "ltr";
      }
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  const isDark = variant === "dark";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg border p-0.5 text-xs",
        isDark
          ? "border-slate-700/80 bg-slate-800/80 text-slate-300"
          : "border-slate-200 bg-slate-100/80 text-slate-600",
        switching && "opacity-60"
      )}
      role="group"
      aria-label="Language toggle"
    >
      {!compact && (
        <Languages
          className={cn(
            "mx-1.5 h-3.5 w-3.5",
            isDark ? "text-slate-400" : "text-muted-foreground"
          )}
        />
      )}
      <Tooltip content="Switch to English" side="bottom">
        <button
          type="button"
          disabled={switching}
          onClick={() => switchTo("en")}
          className={cn(
            "rounded-md px-2 py-1 font-semibold transition-colors",
            locale === "en"
              ? isDark
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white text-slate-900 shadow-sm"
              : isDark
                ? "text-slate-400 hover:text-white"
                : "text-slate-500 hover:text-slate-900"
          )}
        >
          EN
        </button>
      </Tooltip>
      <Tooltip content="اردو زبان میں تبدیل کریں" side="bottom">
        <button
          type="button"
          disabled={switching}
          onClick={() => switchTo("ur")}
          className={cn(
            "rounded-md px-2 py-1 font-semibold transition-colors",
            locale === "ur"
              ? isDark
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white text-slate-900 shadow-sm"
              : isDark
                ? "text-slate-400 hover:text-white"
                : "text-slate-500 hover:text-slate-900"
          )}
        >
          اردو
        </button>
      </Tooltip>
    </div>
  );
}
