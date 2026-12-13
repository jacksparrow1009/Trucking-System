"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, MessageCircle, Search, X } from "lucide-react";
import { formatPkr } from "@/lib/format";
import { shouldQueryDatabaseForText, useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import type {
  KhataCustomerRowDto,
  KhataDriverAdvanceRowDto,
  KhataTruckOwnerRowDto,
} from "@/app/api/khata/route";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";

interface KhataOverviewClientProps {
  initialCustomerRows: KhataCustomerRowDto[];
  initialTruckOwnerRows: KhataTruckOwnerRowDto[];
  initialDriverAdvanceRows: KhataDriverAdvanceRowDto[];
}

export function KhataOverviewClient({
  initialCustomerRows,
  initialTruckOwnerRows,
  initialDriverAdvanceRows,
}: KhataOverviewClientProps) {
  const { t, locale } = useI18n();
  const isUrdu = locale === "ur";

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [onlyDue, setOnlyDue] = useState(false);
  const [isSearchingDb, setIsSearchingDb] = useState(false);

  const [serverCustomers, setServerCustomers] =
    useState<KhataCustomerRowDto[]>(initialCustomerRows);
  const [serverTruckOwners, setServerTruckOwners] =
    useState<KhataTruckOwnerRowDto[]>(initialTruckOwnerRows);
  const [serverDriverAdvances, setServerDriverAdvances] =
    useState<KhataDriverAdvanceRowDto[]>(initialDriverAdvanceRows);

  const hasMountedRef = useRef(false);
  const hasQueriedDbRef = useRef(false);
  const lastFetchedKeyRef = useRef<string>("");

  // Instant 0ms local filtering
  const customerRows = useMemo(() => {
    const map = new Map<string, KhataCustomerRowDto>();
    for (const r of serverCustomers) map.set(r.party_id, r);
    for (const r of initialCustomerRows) {
      if (!map.has(r.party_id)) map.set(r.party_id, r);
    }
    const q = query.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => {
        if (onlyDue && r.balance_due_paisa <= 0) return false;
        if (!q) return true;
        return (
          r.party_name.toLowerCase().includes(q) ||
          (r.party_phone?.toLowerCase().includes(q) ?? false) ||
          (r.party_city?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.balance_due_paisa - a.balance_due_paisa);
  }, [initialCustomerRows, serverCustomers, query, onlyDue]);

  const truckOwnerRows = useMemo(() => {
    const map = new Map<string, KhataTruckOwnerRowDto>();
    for (const r of serverTruckOwners) map.set(r.party_id, r);
    for (const r of initialTruckOwnerRows) {
      if (!map.has(r.party_id)) map.set(r.party_id, r);
    }
    const q = query.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => {
        if (onlyDue && r.balance_due_paisa <= 0) return false;
        if (!q) return true;
        return (
          r.party_name.toLowerCase().includes(q) ||
          (r.party_phone?.toLowerCase().includes(q) ?? false) ||
          (r.party_city?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.balance_due_paisa - a.balance_due_paisa);
  }, [initialTruckOwnerRows, serverTruckOwners, query, onlyDue]);

  const driverAdvanceRows = useMemo(() => {
    const map = new Map<string, KhataDriverAdvanceRowDto>();
    for (const r of serverDriverAdvances) map.set(r.trip_id, r);
    for (const r of initialDriverAdvanceRows) {
      if (!map.has(r.trip_id)) map.set(r.trip_id, r);
    }
    const q = query.trim().toLowerCase();
    return Array.from(map.values()).filter((r) => {
      if (onlyDue && r.driver_advance_outstanding_paisa <= 0) return false;
      if (!q) return true;
      return (
        r.trip_number.toLowerCase().includes(q) ||
        r.truck_number.toLowerCase().includes(q) ||
        r.driver_name.toLowerCase().includes(q)
      );
    });
  }, [initialDriverAdvanceRows, serverDriverAdvances, query, onlyDue]);

  // 500ms debounced live DB search (never fires on every letter)
  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      setIsSearchingDb(false);
      return;
    }

    if (!onlyDue && !shouldQueryDatabaseForText(trimmed, hasQueriedDbRef.current)) {
      setIsSearchingDb(false);
      return;
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (onlyDue) params.set("onlyDue", "1");

    const queryKey = params.toString();
    if (queryKey === lastFetchedKeyRef.current) {
      setIsSearchingDb(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingDb(true);

    (async () => {
      try {
        const res = await fetch(`/api/khata?${queryKey}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          customerRows?: KhataCustomerRowDto[];
          truckOwnerRows?: KhataTruckOwnerRowDto[];
          driverAdvanceRows?: KhataDriverAdvanceRowDto[];
        };
        lastFetchedKeyRef.current = queryKey;
        hasQueriedDbRef.current = true;
        if (Array.isArray(data.customerRows)) setServerCustomers(data.customerRows);
        if (Array.isArray(data.truckOwnerRows)) setServerTruckOwners(data.truckOwnerRows);
        if (Array.isArray(data.driverAdvanceRows)) setServerDriverAdvances(data.driverAdvanceRows);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep instant local rows visible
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
  }, [debouncedQuery, onlyDue]);

  return (
    <div className="space-y-6">
      {/* Live Search & Quick Due Filter */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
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
                  ? "پارٹی کا نام، فون نمبر، شہر یا ڈرائیور تلاش کریں..."
                  : "Search party name, phone, city, truck, or driver..."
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyDue(false)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                !onlyDue
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isUrdu ? "تمام پارٹیاں" : "All Parties"}
            </button>
            <button
              type="button"
              onClick={() => setOnlyDue(true)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                onlyDue
                  ? "border-amber-600 bg-amber-50 text-amber-900 shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isUrdu ? "صرف بقایا دار" : "Only Balance Due"}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* 1. Customer Khata Table */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>{t.khata.customerKhataTitle}</CardTitle>
          <CardDescription>{t.khata.customerKhataDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {customerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              {isSearchingDb
                ? isUrdu
                  ? "ڈیٹابیس میں تلاش جاری ہے..."
                  : "Searching database..."
                : t.dashboard.noOutstandingDues}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.nav.parties}</th>
                    <th className="px-4 py-3 text-right">{t.khata.totalBilled}</th>
                    <th className="px-4 py-3 text-right">{t.khata.received}</th>
                    <th className="px-4 py-3 text-right">{t.khata.onAccount}</th>
                    <th className="px-4 py-3 text-right">{t.khata.balanceOwed}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerRows.map((row) => (
                    <tr key={row.party_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/khata/${row.party_id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {row.party_name}
                        </Link>
                        {(row.party_city || row.party_phone) && (
                          <div className="text-xs text-muted-foreground">
                            {[row.party_city, row.party_phone].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end">
                        {formatPkr(row.total_billed_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end text-emerald-700">
                        {formatPkr(row.total_received_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end text-muted-foreground">
                        {formatPkr(row.unallocated_on_account_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end font-bold">
                        <span
                          className={
                            row.balance_due_paisa > 0
                              ? "text-amber-700"
                              : row.balance_due_paisa < 0
                                ? "text-emerald-700"
                                : "text-foreground"
                          }
                        >
                          {formatPkr(row.balance_due_paisa)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          <Tooltip
                            content={
                              isUrdu
                                ? "واٹس ایپ پر کھاتہ بقایا بھیجیں"
                                : "Send Khata reminder on WhatsApp"
                            }
                          >
                            <Button
                              asChild
                              size="icon"
                              variant="outline"
                              aria-label="WhatsApp Khata reminder"
                              className="h-8 w-8 border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <a href={row.whatsapp_url} target="_blank" rel="noopener noreferrer">
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            </Button>
                          </Tooltip>
                          {row.balance_due_paisa > 0 && (
                            <Button asChild size="sm">
                              <Link
                                href={`/payments/new?purpose=customer_freight&party_id=${row.party_id}`}
                              >
                                {isUrdu ? "وصولی" : "Collect"}
                              </Link>
                            </Button>
                          )}
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/khata/${row.party_id}`}>{t.common.viewStatement}</Link>
                          </Button>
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

      {/* 2. Truck Owner Dues (Strictly Separate) */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>{t.khata.truckOwnerDuesTitle}</CardTitle>
          <CardDescription>{t.khata.truckOwnerDuesDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {truckOwnerRows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">—</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3 text-left">{t.dashboard.truckOwnerDues}</th>
                    <th className="px-4 py-3 text-right">{t.khata.agreedHire}</th>
                    <th className="px-4 py-3 text-right">{t.khata.paid}</th>
                    <th className="px-4 py-3 text-right">{t.khata.balanceDueMalik}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {truckOwnerRows.map((row) => (
                    <tr key={row.party_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/khata/${row.party_id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {row.party_name}
                        </Link>
                        {row.party_phone && (
                          <div className="text-xs text-muted-foreground">{row.party_phone}</div>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end">
                        {formatPkr(row.total_agreed_hire_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end text-emerald-700">
                        {formatPkr(row.total_paid_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end font-bold text-sky-800">
                        {formatPkr(row.balance_due_paisa)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="flex justify-end gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/khata/${row.party_id}`}>{t.common.viewStatement}</Link>
                          </Button>
                          {row.balance_due_paisa > 0 && (
                            <Button asChild size="sm">
                              <Link
                                href={`/payments/new?purpose=truck_hire_payment&party_id=${row.party_id}`}
                              >
                                {t.khata.payMalik}
                              </Link>
                            </Button>
                          )}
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

      {/* 3. Owned Truck Driver Advances */}
      {driverAdvanceRows.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>
              {isUrdu ? "ڈرائیور ایڈوانس (اپنی گاڑیاں)" : "Driver Cash Advances (Owned Gaaris)"}
            </CardTitle>
            <CardDescription>
              {isUrdu
                ? "ڈرائیور ایڈوانس تب تک بقایا رہتا ہے جب تک ٹرپ کے اخراجات اور واپس کیش درج نہ ہو۔"
                : "Driver advances stay outstanding until supported trip expenses and returned cash settle them."}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-header-slate">
                  <tr>
                    <th className="px-4 py-3">Trip / Gaari / Driver</th>
                    <th className="px-4 py-3 text-right">Advance Issued</th>
                    <th className="px-4 py-3 text-right">Settled via Expenses</th>
                    <th className="px-4 py-3 text-right">Cash Returned</th>
                    <th className="px-4 py-3 text-right">Advance Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {driverAdvanceRows.map((row) => (
                    <tr key={row.trip_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/trips/${row.trip_id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {row.trip_number} · {row.truck_number}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          Driver: {row.driver_name}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(row.driver_advances_issued_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(row.expenses_from_advance_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {formatPkr(row.driver_cash_returned_paisa)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold">
                        {formatPkr(row.driver_advance_outstanding_paisa)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
