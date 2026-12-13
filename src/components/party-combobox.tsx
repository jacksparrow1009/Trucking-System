"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { filterPartiesByQuery } from "@/lib/party-search";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useI18n } from "@/components/i18n-provider";
import type { Party } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PartyComboboxProps {
  id?: string;
  parties: Party[];
  value: string;
  onChange: (partyId: string, party: Party | null) => void;
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  allowClear?: boolean;
  showType?: boolean;
}

export function PartyCombobox({
  id,
  parties,
  value,
  onChange,
  placeholder,
  required = false,
  invalid = false,
  allowClear = false,
  showType = false,
}: PartyComboboxProps) {
  const { f } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [remoteParties, setRemoteParties] = useState<Party[]>([]);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [pickedCache, setPickedCache] = useState<Party | null>(null);
  const lastFetchedQueryRef = useRef<string>("");

  const allParties = useMemo(() => {
    const map = new Map<string, Party>();
    for (const p of parties) map.set(p.id, p);
    for (const p of remoteParties) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    if (pickedCache && !map.has(pickedCache.id)) {
      map.set(pickedCache.id, pickedCache);
    }
    return Array.from(map.values());
  }, [parties, remoteParties, pickedCache]);

  const selectedParty = useMemo(
    () => allParties.find((p) => p.id === value) ?? null,
    [allParties, value]
  );

  const filtered = useMemo(() => filterPartiesByQuery(allParties, query), [allParties, query]);

  // 500ms debounced live DB lookup (minimum 2 characters) so typing letter-by-letter never spams requests
  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!open || trimmed.length < 2) {
      setIsSearchingDb(false);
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
        const res = await fetch(`/api/parties?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { parties?: Party[] };
        if (Array.isArray(data.parties)) {
          lastFetchedQueryRef.current = trimmed;
          setRemoteParties(data.parties);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          // Keep local filtered list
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
  }, [open, debouncedQuery]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, open]);

  function selectParty(party: Party) {
    setPickedCache(party);
    onChange(party.id, party);
    setOpen(false);
    setQuery("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filtered[highlightIndex];
      if (chosen) selectParty(chosen);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  const displayLabel = selectedParty
    ? `${selectedParty.name}${selectedParty.city ? ` (${selectedParty.city})` : ""}`
    : "";

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        {isSearchingDb ? (
          <Loader2 className="pointer-events-none absolute start-3 h-4 w-4 animate-spin text-emerald-600" />
        ) : (
          <Search className="pointer-events-none absolute start-3 h-4 w-4 text-muted-foreground" />
        )}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-required={required}
          aria-invalid={invalid}
          autoComplete="off"
          placeholder={placeholder ?? f.paymentForm.partyPlaceholder}
          value={open ? query : displayLabel}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            "flex h-10 w-full rounded-lg border bg-white pe-14 ps-9 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.03)] ring-offset-background transition-colors placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2",
            invalid
              ? "border-red-500 focus-visible:border-red-600 focus-visible:ring-red-200"
              : "border-slate-300/90 hover:border-slate-400/90 focus-visible:border-emerald-600 focus-visible:ring-ring/30"
          )}
        />
        <div className="absolute end-2 flex items-center gap-0.5">
          {allowClear && value && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onClick={() => {
                onChange("", null);
                setQuery("");
              }}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle party list"
            onClick={() => {
              setOpen((prev) => !prev);
              if (!open) inputRef.current?.focus();
            }}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-card py-1 shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">{f.common.noMatches}</div>
          ) : (
            filtered.map((p, idx) => {
              const isSelected = p.id === value;
              const isHighlighted = idx === highlightIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectParty(p);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm",
                    isHighlighted ? "bg-primary/10 text-foreground" : "hover:bg-muted/50"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[
                        p.city,
                        p.phone,
                        showType ? p.party_type.replace("_", " ") : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
