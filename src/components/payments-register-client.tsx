"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Printer, Search, X } from "lucide-react";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatMethodLabel, formatPurposeLabel } from "@/lib/ledger/engine";
import { matchesPaymentRow, type PaymentRegisterRow } from "@/lib/search/query";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import {
  AllocateReceiptDialog,
  ReversePaymentDialog,
  type OpenBiltyOption,
} from "@/components/payment-actions";

interface PaymentsRegisterClientProps {
  initialRows: PaymentRegisterRow[];
  openBiltiesByPayer: Record<string, OpenBiltyOption[]>;
  isOwner: boolean;
}

export function PaymentsRegisterClient({
  initialRows,
  openBiltiesByPayer,
  isOwner,
}: PaymentsRegisterClientProps) {
  const { t, locale } = useI18n();
  const isUrdu = locale === "ur";

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [direction, setDirection] = useState("");
  const [date, setDate] = useState("");
  const [serverRows, setServerRows] = useState<PaymentRegisterRow[]>(initialRows);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");

  const instantRows = useMemo(() => {
    const map = new Map<string, PaymentRegisterRow>();
    for (const r of serverRows) map.set(r.id, r);
    for (const r of initialRows) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values())
      .filter((row) => matchesPaymentRow(row, { q: query, direction, date }))
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  }, [initialRows, serverRows, query, direction, date]);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      setIsSearchingDb(false);
      return;
    }

    const hasStructuredFilter = Boolean(direction || date);
    if (!hasStructuredFilter && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
      setIsSearchingDb(false);
      return;
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (direction) params.set("direction", direction);
    if (date) params.set("date", date);

    const queryKey = params.toString();
    if (queryKey === lastFetchedKeyRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/payments?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { rows?: PaymentRegisterRow[] };
        if (Array.isArray(data.rows)) {
          lastFetchedKeyRef.current = queryKey;
          hasQueriedDbRef.current = true;
          setServerRows(data.rows);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep instant local matches visible
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingDb(false);
        }
      }
    })();

    return () => {
      controller.abort();
      setIsSearchingDb(false);
    };
  }, [debouncedQuery, direction, date]);

  const hasActiveFilter = Boolean(query.trim() || direction || date);

  return (
    <div className="space-y-4">
      {/* Direction Pills + Live Search Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDirection("")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !direction
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {isUrdu ? "تمام" : "All"}
              </button>
              <button
                type="button"
                onClick={() => setDirection("receipt")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  direction === "receipt"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {isUrdu ? "پیسے آئے (وصولی)" : "Cash In (Receipts)"}
              </button>
              <button
                type="button"
                onClick={() => setDirection("payout")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  direction === "payout"
                    ? "border-rose-600 bg-rose-50 text-rose-800 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {isUrdu ? "پیسے دیے (ادائیگی)" : "Cash Out (Payouts)"}
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:max-w-xl">
              <div className="relative flex-1">
                {isSearchingDb ? (
                  <Loader2 className="pointer-events-none absolute start-3 top-3 h-4 w-4 animate-spin text-emerald-600" />
                ) : (
                  <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                )}
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isUrdu
                      ? "رسید نمبر، پارٹی، حوالہ یا طریقہ تلاش کریں..."
                      : "Search receipt #, party, reference, method, or notes..."
                  }
                  className="pe-9 ps-9"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={isUrdu ? "تلاش صاف کریں" : "Clear search"}
                    className="absolute end-2.5 top-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="sm:w-40"
              />
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setDirection("");
                    setDate("");
                  }}
                  className="shrink-0"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">{isUrdu ? "صاف" : "Clear"}</span>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Register Table */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {instantRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {isSearchingDb
                ? isUrdu
                  ? "ڈیٹابیس میں تلاش جاری ہے..."
                  : "Searching database..."
                : t.payments.noPayments}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.payments.receiptDate}</th>
                    <th className="px-4 py-3 text-left">{t.payments.partyPurpose}</th>
                    <th className="px-4 py-3 text-left">{t.payments.method}</th>
                    <th className="px-4 py-3 text-right">{t.common.amount}</th>
                    <th className="px-4 py-3 text-left">{t.payments.allocationStatus}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {instantRows.map((p) => {
                    const canAllocate =
                      !p.is_reversal &&
                      !p.reversed_at &&
                      p.direction === "receipt" &&
                      p.purpose === "customer_freight" &&
                      p.unallocated_paisa > 0 &&
                      p.party_id !== null;
                    const canReverse = isOwner && !p.is_reversal && !p.reversed_at;

                    return (
                      <tr
                        key={p.id}
                        className={
                          p.is_reversal
                            ? "bg-red-50/40"
                            : p.reversed_at
                              ? "opacity-65"
                              : "hover:bg-muted/30"
                        }
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono font-semibold">{p.receipt_number}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatDateKarachi(p.payment_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">
                            {p.party_id && p.party_name ? (
                              <Link
                                href={`/khata/${p.party_id}`}
                                className="hover:text-primary hover:underline"
                              >
                                {p.party_name}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatPurposeLabel(p.purpose)}
                            {p.notes ? ` · ${p.notes}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <Badge variant={p.method === "cash" ? "default" : "outline"}>
                            {formatMethodLabel(p.method)}
                          </Badge>
                          {p.reference_no && (
                            <div className="mt-0.5 text-xs text-muted-foreground">
                              Ref: {p.reference_no}
                            </div>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right align-top font-bold">
                          <span
                            className={
                              p.direction === "receipt" ? "text-emerald-700" : "text-red-700"
                            }
                          >
                            {p.direction === "receipt" ? "+" : "-"}
                            {formatPkr(p.amount_paisa)}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-xs">
                          {p.is_reversal ? (
                            <Badge variant="destructive">Linked Reversal</Badge>
                          ) : p.reversed_at ? (
                            <div>
                              <Badge variant="destructive">Reversed</Badge>
                              {p.reversal_reason && (
                                <p className="mt-1 text-muted-foreground">{p.reversal_reason}</p>
                              )}
                            </div>
                          ) : p.purpose === "customer_freight" ? (
                            <div className="tabular-nums">
                              <div>Allocated: {formatPkr(p.allocated_paisa)}</div>
                              {p.unallocated_paisa > 0 && (
                                <div className="font-semibold text-amber-700">
                                  On Account: {formatPkr(p.unallocated_paisa)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="success">Posted</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Tooltip
                              content={
                                isUrdu ? "رسید پرنٹ / پی ڈی ایف" : "Print Rasid / Save PDF"
                              }
                            >
                              <Button asChild size="icon" variant="ghost" aria-label="Print Rasid">
                                <Link href={`/payments/${p.id}/print`}>
                                  <Printer className="h-4 w-4" />
                                </Link>
                              </Button>
                            </Tooltip>
                            {canAllocate && p.party_id && (
                              <AllocateReceiptDialog
                                paymentId={p.id}
                                receiptNumber={p.receipt_number}
                                unallocatedPaisa={p.unallocated_paisa}
                                openBilties={openBiltiesByPayer[p.party_id] ?? []}
                              />
                            )}
                            {canReverse && (
                              <ReversePaymentDialog
                                paymentId={p.id}
                                receiptNumber={p.receipt_number}
                                amountPaisa={p.amount_paisa}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
