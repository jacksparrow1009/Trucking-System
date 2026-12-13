"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Search, X } from "lucide-react";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { matchesTripRow, type TripRegisterRow } from "@/lib/search/query";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { ArrangementBadge, TripStatusBadge } from "@/components/status-badges";

interface TripsRegisterClientProps {
  initialRows: TripRegisterRow[];
  initialCounts: {
    all: number;
    dispatched: number;
    completed: number;
  };
  initialQuery: string;
  initialStatus: string;
}

export function TripsRegisterClient({
  initialRows,
  initialCounts,
  initialQuery,
  initialStatus,
}: TripsRegisterClientProps) {
  const { t, locale } = useI18n();
  const isUrdu = locale === "ur";

  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const debouncedQuery = useDebouncedValue(query, 500);
  const [serverRows, setServerRows] = useState<TripRegisterRow[]>(initialRows);
  const [isSearchingDb, setIsSearchingDb] = useState(false);

  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");
  const initialHasFilterRef = useRef(Boolean(initialQuery || initialStatus));

  const instantRows = useMemo(() => {
    const mergedMap = new Map<string, TripRegisterRow>();
    for (const r of serverRows) mergedMap.set(r.id, r);
    for (const r of initialRows) {
      if (!mergedMap.has(r.id)) mergedMap.set(r.id, r);
    }
    return Array.from(mergedMap.values())
      .filter((row) => matchesTripRow(row, { q: query, status }))
      .sort((a, b) => b.trip_date.localeCompare(a.trip_date));
  }, [initialRows, serverRows, query, status]);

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
    if (status) params.set("status", status);

    const queryKey = params.toString();
    const nextUrl = queryKey ? `/trips?${queryKey}` : "/trips";
    window.history.replaceState(null, "", nextUrl);

    if (!status && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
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
        const res = await fetch(`/api/trips?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { rows?: TripRegisterRow[] };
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
  }, [debouncedQuery, status]);

  const tabs = [
    {
      id: "all",
      label: isUrdu ? "تمام ٹرپس" : "All Trips",
      count: initialCounts.all,
      active: !status,
      onClick: () => setStatus(""),
    },
    {
      id: "dispatched",
      label: t.status.dispatched,
      count: initialCounts.dispatched,
      active: status === "dispatched",
      onClick: () => setStatus("dispatched"),
    },
    {
      id: "completed",
      label: t.status.allDelivered,
      count: initialCounts.completed,
      active: status === "completed",
      onClick: () => setStatus("completed"),
    },
  ];

  const hasActiveFilter = Boolean(query.trim() || status);

  return (
    <div className="space-y-4">
      {/* Instant Preset Tabs + Live Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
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

        <div className="flex w-full items-center gap-2 lg:max-w-md">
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
                  ? "ٹرپ نمبر، گاڑی نمبر، ڈرائیور، روٹ یا مالک تلاش کریں..."
                  : "Search trip #, truck plate, driver, route, or owner..."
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
          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setStatus("");
              }}
              className="h-10 shrink-0"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">{isUrdu ? "صاف" : "Clear"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Trips Table */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {instantRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {isSearchingDb
                ? isUrdu
                  ? "ڈیٹابیس میں تلاش جاری ہے..."
                  : "Searching database..."
                : t.trips.noTrips}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.trips.tripNoDate}</th>
                    <th className="px-4 py-3 text-left">{t.trips.gaariDriver}</th>
                    <th className="px-4 py-3 text-left">{t.trips.arrangement}</th>
                    <th className="px-4 py-3 text-left">{t.trips.routeBilties}</th>
                    <th className="px-4 py-3 text-right">{t.trips.hireComm}</th>
                    <th className="px-4 py-3 text-right">{t.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {instantRows.map((trip) => {
                    const progressPct =
                      trip.total_stops > 0
                        ? Math.round((trip.delivered_stops / trip.total_stops) * 100)
                        : 0;
                    return (
                      <tr key={trip.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 align-top">
                          <Tooltip
                            content={
                              isUrdu
                                ? "ٹرپ کی تفصیل اور ڈلیوری کھولیں"
                                : "Open trip manifest, expenses & deliveries"
                            }
                          >
                            <Link
                              href={`/trips/${trip.id}`}
                              dir="ltr"
                              className="inline-block font-mono font-bold text-emerald-700 hover:underline"
                            >
                              {trip.trip_number}
                            </Link>
                          </Tooltip>
                          <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                            {formatDateKarachi(trip.trip_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div dir="ltr" className="truck-plate">
                            {trip.truck_number}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {trip.driver_name}
                            {trip.owner_name ? ` · ${trip.owner_name}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <ArrangementBadge arrangement={trip.arrangement} locale={locale} />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className="route-pill">
                            {trip.route_origin} → {trip.route_destination}
                          </span>
                          <div className="mt-2 max-w-[200px]">
                            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                              <span>
                                <strong className="text-emerald-700">{trip.delivered_stops}</strong>
                                /{trip.total_stops} {t.status.delivered}
                              </span>
                              {trip.in_transit_stops > 0 && (
                                <span className="font-semibold text-sky-700">
                                  {trip.in_transit_stops} {t.status.inTransit}
                                </span>
                              )}
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-right align-top font-bold text-slate-900">
                          {trip.arrangement === "hired"
                            ? formatPkr(trip.agreed_hire_paisa)
                            : trip.arrangement === "commission"
                              ? formatPkr(trip.commission_paisa)
                              : t.status.ownedTruck}
                        </td>
                        <td className="px-4 py-3 text-end align-top">
                          <div className="flex flex-col items-end gap-1.5">
                            <TripStatusBadge status={trip.status} locale={locale} />
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/trips/${trip.id}`}>{t.trips.openTrip}</Link>
                            </Button>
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
