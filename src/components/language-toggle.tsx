"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import type { Locale } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

export function LanguageToggle({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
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
      // Update document dir immediately for snappy feel before server refresh
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
        document.documentElement.dir = next === "ur" ? "rtl" : "ltr";
      }
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border bg-muted/40 p-0.5 text-xs",
        switching && "opacity-60"
      )}
      role="group"
      aria-label="Language toggle"
    >
      {!compact && <Languages className="mx-1.5 h-3.5 w-3.5 text-muted-foreground" />}
      <button
        type="button"
        disabled={switching}
        onClick={() => switchTo("en")}
        className={cn(
          "rounded px-2 py-1 font-semibold transition-colors",
          locale === "en"
            ? "bg-card text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        EN
      </button>
      <button
        type="button"
        disabled={switching}
        onClick={() => switchTo("ur")}
        className={cn(
          "rounded px-2 py-1 font-semibold transition-colors",
          locale === "ur"
            ? "bg-card text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        اردو
      </button>
    </div>
  );
}
