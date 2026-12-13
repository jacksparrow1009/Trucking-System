"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Search, X } from "lucide-react";
import { formatDateTimeKarachi } from "@/lib/format";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import type { AuditCategory, AuditEvent } from "@/lib/audit";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

interface AuditLogClientProps {
  initialEvents: AuditEvent[];
  initialCategory: string;
  biltiesLabel: string;
}

export function AuditLogClient({
  initialEvents,
  initialCategory,
  biltiesLabel,
}: AuditLogClientProps) {
  const { locale } = useI18n();
  const isUrdu = locale === "ur";

  const [category, setCategory] = useState(initialCategory || "all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [serverEvents, setServerEvents] = useState<AuditEvent[]>(initialEvents);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");

  const filtered = useMemo(() => {
    const map = new Map<string, AuditEvent>();
    for (const ev of serverEvents) map.set(ev.id, ev);
    for (const ev of initialEvents) {
      if (!map.has(ev.id)) map.set(ev.id, ev);
    }

    let list = Array.from(map.values());
    if (category !== "all") {
      list =
        category === "ops"
          ? list.filter((e) => e.category === "trip" || e.category === "delivery")
          : list.filter((e) => e.category === (category as AuditCategory));
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.reference.toLowerCase().includes(q) ||
          e.details.toLowerCase().includes(q) ||
          e.actorName.toLowerCase().includes(q) ||
          (e.amountLabel?.toLowerCase().includes(q) ?? false)
      );
    }

    return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [initialEvents, serverEvents, category, query]);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      setIsSearchingDb(false);
      return;
    }

    const params = new URLSearchParams();
    if (category && category !== "all") params.set("cat", category);
    if (trimmed) params.set("q", trimmed);

    const queryKey = params.toString();
    const nextUrl = queryKey ? `/audit?${queryKey}` : "/audit";
    window.history.replaceState(null, "", nextUrl);

    if (category === "all" && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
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
        const res = await fetch(`/api/audit?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { events?: AuditEvent[] };
        if (Array.isArray(data.events)) {
          lastFetchedKeyRef.current = queryKey;
          hasQueriedDbRef.current = true;
          setServerEvents(data.events);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep instant local matches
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
  }, [category, debouncedQuery]);

  const correctionCount = initialEvents.filter((e) => e.category === "correction").length;

  const tabs = [
    { id: "all", label: `${isUrdu ? "تمام" : "All"} (${initialEvents.length})` },
    {
      id: "correction",
      label: `${isUrdu ? "منسوخی اور واپسی" : "Reversals & Cancels"} (${correctionCount})`,
    },
    { id: "payment", label: isUrdu ? "وصولی اور ادائیگی" : "Payments" },
    { id: "bilty", label: biltiesLabel },
    { id: "ops", label: isUrdu ? "ٹرپس اور ڈلیوری" : "Trips & Deliveries" },
    { id: "cashbook", label: isUrdu ? "کیش بک بندش" : "Cashbook Closings" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={category === tab.id ? "default" : "outline"}
              onClick={() => setCategory(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full lg:max-w-sm">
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
                ? "بلٹی، رسید، گاڑی یا اسٹاف کا نام تلاش کریں..."
                : "Search bilty, receipt, truck, or staff member..."
            }
            className="pe-8 ps-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={isUrdu ? "تلاش صاف کریں" : "Clear search"}
              className="absolute end-2 top-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {isSearchingDb
                ? isUrdu
                  ? "ڈیٹابیس میں تلاش جاری ہے..."
                  : "Searching database..."
                : isUrdu
                  ? "اس کیٹیگری کے لیے کوئی آڈٹ ریکارڈ نہیں ملا۔"
                  : "No audit events recorded for this filter yet."}
            </p>
          ) : (
            <div className="divide-y">
              {filtered.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          ev.severity === "danger"
                            ? "destructive"
                            : ev.severity === "warning"
                              ? "warning"
                              : ev.severity === "success"
                                ? "success"
                                : "secondary"
                        }
                      >
                        {ev.title}
                      </Badge>
                      {ev.href ? (
                        <Link
                          href={ev.href}
                          className="font-mono text-sm font-bold text-primary hover:underline"
                        >
                          {ev.reference}
                        </Link>
                      ) : (
                        <span className="font-mono text-sm font-bold">{ev.reference}</span>
                      )}
                      {ev.amountLabel && (
                        <span className="tabular-nums text-xs font-semibold text-foreground">
                          · {ev.amountLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{ev.details}</p>
                  </div>

                  <div className="shrink-0 text-left text-xs text-muted-foreground sm:text-right">
                    <p className="font-semibold text-foreground">
                      {ev.actorName}{" "}
                      <span className="font-normal capitalize text-muted-foreground">
                        ({ev.actorRole})
                      </span>
                    </p>
                    <p>{formatDateTimeKarachi(ev.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
