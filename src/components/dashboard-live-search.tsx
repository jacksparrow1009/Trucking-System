"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, ClipboardList, Loader2, Search, Truck, X } from "lucide-react";
import { formatDateKarachi, formatPkr } from "@/lib/format";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import type {
  GlobalSearchBiltyItem,
  GlobalSearchPartyItem,
  GlobalSearchResults,
  GlobalSearchTripItem,
} from "@/lib/search/query";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DeliveryStatusBadge, TripStatusBadge } from "@/components/status-badges";

interface DashboardLiveSearchProps {
  initialBilties: GlobalSearchBiltyItem[];
  initialTrips: GlobalSearchTripItem[];
  initialParties: GlobalSearchPartyItem[];
}

export function DashboardLiveSearch({
  initialBilties,
  initialTrips,
  initialParties,
}: DashboardLiveSearchProps) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const isUrdu = locale === "ur";

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [open, setOpen] = useState(false);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [dbResults, setDbResults] = useState<GlobalSearchResults | null>(null);
  const lastFetchedQueryRef = useRef<string>("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Instant 0ms local matches
  const localResults = useMemo<GlobalSearchResults>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { bilties: [], trips: [], parties: [] };

    const bilties = initialBilties
      .filter(
        (b) =>
          b.bilty_number.toLowerCase().includes(q) ||
          b.origin.toLowerCase().includes(q) ||
          b.destination.toLowerCase().includes(q) ||
          b.sender_name.toLowerCase().includes(q) ||
          b.receiver_name.toLowerCase().includes(q) ||
          (b.truck_number?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 6);

    const trips = initialTrips
      .filter(
        (tr) =>
          tr.trip_number.toLowerCase().includes(q) ||
          tr.truck_number.toLowerCase().includes(q) ||
          tr.driver_name.toLowerCase().includes(q) ||
          tr.route_origin.toLowerCase().includes(q) ||
          tr.route_destination.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const parties = initialParties
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.phone?.toLowerCase().includes(q) ?? false) ||
          (p.city?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 5);

    return { bilties, trips, parties };
  }, [query, initialBilties, initialTrips, initialParties]);

  // 500ms debounced live DB search across the entire database (minimum 2 characters)
  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setDbResults(null);
      setIsSearchingDb(false);
      lastFetchedQueryRef.current = "";
      return;
    }
    if (trimmed === lastFetchedQueryRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as GlobalSearchResults;
        lastFetchedQueryRef.current = trimmed;
        setDbResults(data);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Fallback silently to local results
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
  }, [debouncedQuery]);

  // Merge instant local + live DB results (DB wins on overlap so full history is shown)
  const merged = useMemo<GlobalSearchResults>(() => {
    if (!dbResults) return localResults;

    const biltyMap = new Map<string, GlobalSearchBiltyItem>();
    for (const b of dbResults.bilties) biltyMap.set(b.id, b);
    for (const b of localResults.bilties) {
      if (!biltyMap.has(b.id)) biltyMap.set(b.id, b);
    }

    const tripMap = new Map<string, GlobalSearchTripItem>();
    for (const tr of dbResults.trips) tripMap.set(tr.id, tr);
    for (const tr of localResults.trips) {
      if (!tripMap.has(tr.id)) tripMap.set(tr.id, tr);
    }

    const partyMap = new Map<string, GlobalSearchPartyItem>();
    for (const p of dbResults.parties) partyMap.set(p.id, p);
    for (const p of localResults.parties) {
      if (!partyMap.has(p.id)) partyMap.set(p.id, p);
    }

    return {
      bilties: Array.from(biltyMap.values()).slice(0, 6),
      trips: Array.from(tripMap.values()).slice(0, 5),
      parties: Array.from(partyMap.values()).slice(0, 5),
    };
  }, [localResults, dbResults]);

  const totalCount = merged.bilties.length + merged.trips.length + merged.parties.length;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    router.push(trimmed ? `/bilties?q=${encodeURIComponent(trimmed)}` : "/bilties");
  }

  return (
    <div ref={containerRef} className="relative">
      <Card className="border-slate-200/90 bg-white">
        <CardContent className="p-3">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              {isSearchingDb ? (
                <Loader2 className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 animate-spin text-emerald-600" />
              ) : (
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              )}
              <input
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDbResults(null);
                  setOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                }}
                type="text"
                placeholder={t.dashboard.searchPlaceholder}
                className="flex h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-base transition-colors placeholder:text-slate-400 focus:bg-white focus-visible:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setDbResults(null);
                  }}
                  aria-label={isUrdu ? "تلاش صاف کریں" : "Clear search"}
                  className="absolute right-2.5 top-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button type="submit" size="lg">
              {t.dashboard.searchButton}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Instant Live Dropdown Results (Bilties, Trucks/Trips, Parties) */}
      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 max-h-[440px] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
          {totalCount === 0 ? (
            <div className="flex items-center justify-center gap-2 p-6 text-sm text-slate-500">
              {isSearchingDb ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>{isUrdu ? "مکمل ڈیٹابیس میں تلاش جاری ہے..." : "Searching full database..."}</span>
                </>
              ) : (
                <span>
                  {isUrdu
                    ? `"${query.trim()}" کے لیے کوئی بلٹی، گاڑی یا پارٹی نہیں ملی`
                    : `No bilty, truck, or party found for "${query.trim()}"`}
                </span>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {/* Matching Bilties */}
              {merged.bilties.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <ClipboardList className="h-3.5 w-3.5 text-emerald-600" />
                    {t.nav.bilties} ({merged.bilties.length})
                  </div>
                  {merged.bilties.map((b) => (
                    <Link
                      key={b.id}
                      href={`/bilties/${b.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-emerald-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="font-mono font-bold text-emerald-700">
                            {b.bilty_number}
                          </span>
                          <span className="truncate font-medium text-slate-900">
                            {b.sender_name} → {b.receiver_name}
                          </span>
                          {b.truck_number && (
                            <span dir="ltr" className="truck-plate !py-0 !text-[11px]">
                              {b.truck_number}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {b.origin} → {b.destination} · {formatDateKarachi(b.booking_date)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular-nums text-xs font-bold text-slate-800">
                          {formatPkr(b.agreed_freight_paisa)}
                        </span>
                        <DeliveryStatusBadge status={b.delivery_status} locale={locale} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* Matching Trips / Trucks */}
              {merged.trips.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Truck className="h-3.5 w-3.5 text-sky-600" />
                    {t.nav.dispatchDelivery} ({merged.trips.length})
                  </div>
                  {merged.trips.map((tr) => (
                    <Link
                      key={tr.id}
                      href={`/trips/${tr.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-sky-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="truck-plate !py-0 !text-xs">
                            {tr.truck_number}
                          </span>
                          <span dir="ltr" className="font-mono text-xs font-semibold text-slate-700">
                            {tr.trip_number}
                          </span>
                          <span className="truncate text-xs text-slate-600">{tr.driver_name}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {tr.route_origin} → {tr.route_destination} · {formatDateKarachi(tr.trip_date)}
                        </div>
                      </div>
                      <TripStatusBadge status={tr.status} locale={locale} />
                    </Link>
                  ))}
                </div>
              )}

              {/* Matching Parties */}
              {merged.parties.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                    {t.nav.partyKhata} ({merged.parties.length})
                  </div>
                  {merged.parties.map((p) => (
                    <Link
                      key={p.id}
                      href={`/khata/${p.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-amber-50/70"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500">
                          {[p.city, p.phone].filter(Boolean).join(" · ") || "—"}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-emerald-700">
                        {t.common.viewStatement} →
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {/* Footer: View all matching in Bilties */}
              <div className="flex items-center justify-between bg-slate-50/80 px-4 py-2.5 text-xs">
                <span className="text-slate-500">
                  {isSearchingDb
                    ? isUrdu
                      ? "مکمل ڈیٹابیس سے تازہ نتائج..."
                      : "Checking full database..."
                    : isUrdu
                      ? "مکمل ڈیٹابیس کے نتائج"
                      : "Live database results"}
                </span>
                <Link
                  href={`/bilties?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  {isUrdu ? "تمام بلٹیوں میں دیکھیں" : "View all in Bilties"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
