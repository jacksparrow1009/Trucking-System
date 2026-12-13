"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, MessageCircle, Printer, Search, X } from "lucide-react";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { matchesBiltyRow, type BiltyRegisterRow } from "@/lib/search/query";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/status-badges";

interface BiltiesRegisterClientProps {
  initialRows: BiltyRegisterRow[];
  initialCounts: {
    all: number;
    booked: number;
    inTransit: number;
    delivered: number;
    freightDue: number;
  };
  initialQuery: string;
  initialDate: string;
  initialStatus: string;
  initialPay: string;
}

export function BiltiesRegisterClient({
  initialRows,
  initialCounts,
  initialQuery,
  initialDate,
  initialStatus,
  initialPay,
}: BiltiesRegisterClientProps) {
  const { t, locale } = useI18n();
  const isUrdu = locale === "ur";

  const [query, setQuery] = useState(initialQuery);
  const [date, setDate] = useState(initialDate);
  const [status, setStatus] = useState(initialStatus);
  const [pay, setPay] = useState(initialPay);
  const debouncedQuery = useDebouncedValue(query, 500);

  // Store the latest DB-returned rows (starts as initialRows from server render)
  const [serverRows, setServerRows] = useState<BiltyRegisterRow[]>(initialRows);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");
  const initialHasFilterRef = useRef(
    Boolean(initialQuery || initialDate || initialStatus || initialPay)
  );

  // Instant 0ms local filter on already-loaded rows (union of initialRows & latest serverRows)
  const instantRows = useMemo(() => {
    const mergedMap = new Map<string, BiltyRegisterRow>();
    for (const r of serverRows) mergedMap.set(r.id, r);
    for (const r of initialRows) {
      if (!mergedMap.has(r.id)) mergedMap.set(r.id, r);
    }
    return Array.from(mergedMap.values())
      .filter((row) => matchesBiltyRow(row, { q: query, date, status, pay }))
      .sort((a, b) => b.booking_date.localeCompare(a.booking_date));
  }, [initialRows, serverRows, query, date, status, pay]);

  // Silent URL sync (no reload) + 500ms debounced live DB search (never fires on every letter)
  useEffect(() => {
    const trimmed = debouncedQuery.trim();

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (!initialHasFilterRef.current) {
        setIsSearchingDb(false);
        return;
      }
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (date) params.set("date", date);
    if (status) params.set("status", status);
    if (pay) params.set("pay", pay);

    const queryKey = params.toString();
    const nextUrl = queryKey ? `/bilties?${queryKey}` : "/bilties";
    window.history.replaceState(null, "", nextUrl);

    const hasStructuredFilter = Boolean(date || status || pay);
    if (!hasStructuredFilter && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
      setIsSearchingDb(false);
      return;
    }
    if (queryKey === lastFetchedKeyRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/bilties?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { rows?: BiltyRegisterRow[] };
        if (Array.isArray(data.rows)) {
          lastFetchedKeyRef.current = queryKey;
          hasQueriedDbRef.current = true;
          setServerRows(data.rows);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep instant local results visible if network hiccups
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
  }, [debouncedQuery, date, status, pay]);

  const filteredFreightPaisa = useMemo(
    () => instantRows.reduce((sum, b) => sum + b.agreed_freight_paisa, 0),
    [instantRows]
  );

  const filteredDuePaisa = useMemo(
    () =>
      instantRows.reduce(
        (sum, b) =>
          sum +
          (b.delivery_status !== "cancelled" && !b.is_commission_only
            ? Math.max(0, b.balance_due_paisa)
            : 0),
        0
      ),
    [instantRows]
  );

  const hasActiveFilter = Boolean(query.trim() || date || status || pay);

  function clearAllFilters() {
    setQuery("");
    setDate("");
    setStatus("");
    setPay("");
  }

  function applyPreset(nextStatus: string, nextPay: string) {
    setStatus(nextStatus);
    setPay(nextPay);
  }

  const presetViews = [
    {
      id: "all",
      label: isUrdu ? "تمام بلٹیاں" : "All Bilties",
      count: initialCounts.all,
      active: !status && !pay,
      onClick: () => applyPreset("", ""),
    },
    {
      id: "booked",
      label: t.status.booked,
      count: initialCounts.booked,
      active: status === "booked" && !pay,
      onClick: () => applyPreset("booked", ""),
    },
    {
      id: "in_transit",
      label: t.status.inTransit,
      count: initialCounts.inTransit,
      active: status === "in_transit" && !pay,
      onClick: () => applyPreset("in_transit", ""),
    },
    {
      id: "delivered",
      label: t.status.delivered,
      count: initialCounts.delivered,
      active: status === "delivered" && !pay,
      onClick: () => applyPreset("delivered", ""),
    },
    {
      id: "due",
      label: isUrdu ? "بقایا کرایہ" : "Freight Due",
      count: initialCounts.freightDue,
      active: pay === "due",
      onClick: () => applyPreset("", "due"),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Instant Preset Filter Tabs + Live Summary Metrics */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {presetViews.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab.active
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[11px] ${
                  tab.active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span>
            {isUrdu ? "مجموعی کرایہ" : "Total Freight"}:{" "}
            <strong className="tabular-nums text-slate-900">
              {formatPkr(filteredFreightPaisa)}
            </strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            {isUrdu ? "واجب الوصول" : "Total Due"}:{" "}
            <strong className="tabular-nums text-amber-700">{formatPkr(filteredDuePaisa)}</strong>
          </span>
        </div>
      </div>

      {/* Live Search & Filter Bar (Zero Reload, Instant + DB Search) */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              {isSearchingDb ? (
                <Loader2 className="pointer-events-none absolute start-3 top-3 h-4 w-4 animate-spin text-emerald-600" />
              ) : (
                <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              )}
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.dashboard.searchPlaceholder}
                className="pe-9 ps-9"
                aria-label={t.dashboard.searchPlaceholder}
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
              aria-label={isUrdu ? "تاریخ کے مطابق فلٹر" : "Filter by date"}
            />

            <div className="flex gap-2">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label={t.bilties.allStatuses}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">{t.bilties.allStatuses}</option>
                <option value="booked">{t.status.booked}</option>
                <option value="in_transit">{t.status.inTransit}</option>
                <option value="delivered">{t.status.delivered}</option>
                <option value="cancelled">{t.status.cancelled}</option>
              </select>
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearAllFilters}
                  className="shrink-0 px-3"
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
                : t.bilties.noMatch}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.bilties.biltyNoDate}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.senderReceiverPayer}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.routeGoods}</th>
                    <th className="px-4 py-3 text-left">{t.bilties.gaariNo}</th>
                    <th className="px-4 py-3 text-right">{t.bilties.freightPaidDue}</th>
                    <th className="px-4 py-3 text-right">{t.common.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {instantRows.map((b) => (
                    <tr key={b.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 align-top">
                        <Tooltip content={isUrdu ? "بلٹی کی تفصیل کھولیں" : "Open bilty details"}>
                          <Link
                            href={`/bilties/${b.id}`}
                            dir="ltr"
                            className="inline-block font-mono font-bold text-emerald-700 hover:underline"
                          >
                            {b.bilty_number}
                          </Link>
                        </Tooltip>
                        <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                          {formatDateKarachi(b.booking_date)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">
                          {b.sender_name} → {b.receiver_name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <Link
                            href={`/khata/${b.payer_party_id}`}
                            className="underline decoration-slate-300 underline-offset-2 hover:text-emerald-700"
                          >
                            {b.payer_name}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span className="route-pill">
                          {b.origin} → {b.destination}
                        </span>
                        <div className="mt-1 text-xs text-slate-500">
                          <span className="tabular-nums font-medium text-slate-700">
                            {b.package_count} pkg
                          </span>{" "}
                          · {b.goods_description}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {b.trip_id && b.truck_number ? (
                          <Tooltip
                            content={
                              isUrdu
                                ? "گاڑی کا ٹرپ کھولیں"
                                : `Open trip ${b.trip_number ?? ""}`
                            }
                          >
                            <Link
                              href={`/trips/${b.trip_id}`}
                              dir="ltr"
                              className="truck-plate transition-colors hover:border-emerald-400 hover:text-emerald-800"
                            >
                              {b.truck_number}
                            </Link>
                          </Tooltip>
                        ) : (
                          <span className="text-xs text-slate-400">{t.dashboard.unassigned}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="tabular-nums font-bold text-slate-900">
                          {formatPkr(b.agreed_freight_paisa)}
                        </div>
                        {!b.is_commission_only && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            <span className="tabular-nums">{formatPkr(b.allocated_paisa)}</span> ·{" "}
                            <span
                              className={
                                b.balance_due_paisa > 0
                                  ? "font-semibold text-amber-700"
                                  : "font-medium text-emerald-700"
                              }
                            >
                              {t.dashboard.due}{" "}
                              <span className="tabular-nums">
                                {formatPkr(b.balance_due_paisa)}
                              </span>
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="flex flex-col items-end gap-1">
                          <DeliveryStatusBadge status={b.delivery_status} locale={locale} />
                          <PaymentStatusBadge status={b.payment_status} locale={locale} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="flex justify-end gap-1">
                          <Tooltip
                            content={
                              isUrdu
                                ? "بلٹی کی تفصیل اور ڈلیوری دیکھیں"
                                : "Open bilty details & delivery"
                            }
                          >
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/bilties/${b.id}`}>{t.common.open}</Link>
                            </Button>
                          </Tooltip>
                          <Tooltip content={t.common.printPdf}>
                            <Button
                              asChild
                              size="icon"
                              variant="ghost"
                              aria-label={t.common.printPdf}
                            >
                              <Link href={`/bilties/${b.id}/print`}>
                                <Printer className="h-4 w-4" />
                              </Link>
                            </Button>
                          </Tooltip>
                          <Tooltip
                            content={
                              isUrdu
                                ? "واٹس ایپ پر بلٹی تفصیل بھیجیں"
                                : "Send Bilty details on WhatsApp"
                            }
                          >
                            <Button
                              asChild
                              size="icon"
                              variant="ghost"
                              aria-label="Share on WhatsApp"
                              className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <a href={b.whatsapp_url} target="_blank" rel="noopener noreferrer">
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            </Button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
