"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";

export function CashbookDatePicker({ value }: { value: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleChange(nextDate: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    startTransition(() => {
      router.replace(`/cashbook?date=${nextDate}`);
    });
  }

  return (
    <div className="relative flex items-center gap-2">
      <Input
        type="date"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        className="w-40"
        aria-label="Select cashbook date"
      />
      {isPending && <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />}
    </div>
  );
}
