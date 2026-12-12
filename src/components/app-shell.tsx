"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ClipboardList,
  Home,
  Loader2,
  LogOut,
  PlusCircle,
  Settings,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  Banknote,
  CarFront,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { LanguageToggle } from "@/components/language-toggle";
import type { Dictionary, Locale } from "@/lib/i18n/translations";
import type { OrganizationLabels } from "@/lib/labels";
import type { StaffRole } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AppShellProps {
  organizationName: string;
  addaLocation: string;
  userName: string;
  role: StaffRole;
  labels: OrganizationLabels;
  locale: Locale;
  t: Dictionary;
  children: React.ReactNode;
}

export function AppShell({
  organizationName,
  addaLocation,
  userName,
  role,
  labels,
  locale,
  t,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isUrdu = locale === "ur";
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  // Clear pending indicator immediately once the new route renders
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  // Safety timeout so loading indicator can never get stuck on cancelled navigation
  useEffect(() => {
    if (!pendingHref) return;
    const timer = window.setTimeout(() => setPendingHref(null), 12000);
    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  // Instant 0ms navigation feedback on any internal <Link> click
  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.origin);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname.startsWith("/api/")) return;
        if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
          return;
        }
        setPendingHref(dest.pathname);
      } catch {
        // Ignore malformed URLs
      }
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, []);

  const effectivePath = pendingHref ?? pathname;
  const isNavigating = pendingHref !== null && pendingHref !== pathname;

  const primaryNav = [
    {
      href: "/",
      label: t.nav.munshiDesk,
      tip: isUrdu ? "آج کا خلاصہ، تلاش، اور فوری بٹن" : "Home screen with quick actions and today's cash",
      icon: Home,
    },
    {
      href: "/bilties",
      label: isUrdu ? t.nav.bilties : labels.bilties,
      tip: isUrdu ? "تمام بک شدہ، راستے میں، اور ڈلیور بلٹیاں دیکھیں" : "Browse, filter, print & WhatsApp all bilties",
      icon: ClipboardList,
    },
    {
      href: "/trips",
      label: t.nav.dispatchDelivery,
      tip: isUrdu ? "گاڑی روانہ کریں اور ڈلیوری درج کریں" : "Send trucks, print challans & confirm deliveries",
      icon: Truck,
    },
    {
      href: "/khata",
      label: isUrdu ? t.nav.partyKhata : labels.partyKhata,
      tip: isUrdu ? "لینا دینا: پارٹی کھاتہ اور مالکِ گاڑی حساب" : "Money to collect (parties) & owed to truck owners",
      icon: BookOpen,
    },
    {
      href: "/cashbook",
      label: isUrdu ? t.nav.cashbook : labels.cashbook,
      tip: isUrdu ? "آج گلے میں کیش اور رات کی کلوزنگ" : "Today's cash drawer inflows, outflows & closing",
      icon: Wallet,
    },
  ];

  const moreNav = [
    {
      href: "/payments",
      label: t.nav.payments,
      tip: isUrdu ? "پیسے آئے اور دیے کی مکمل فہرست اور رسیدیں" : "All Cash In / Cash Out entries and receipts",
      icon: Banknote,
    },
    {
      href: "/trucks",
      label: t.nav.trucks,
      tip: isUrdu ? "گاڑیوں اور ڈرائیورز کی فہرست" : "Manage saved trucks and default drivers",
      icon: CarFront,
    },
    {
      href: "/parties",
      label: t.nav.parties,
      tip: isUrdu ? "پارٹیوں اور مالکِ گاڑی کی فہرست" : "Manage customers, truck owners & drivers",
      icon: Users,
    },
    ...(role === "owner"
      ? [
          {
            href: "/audit",
            label: t.nav.auditLog,
            tip: isUrdu ? "ہر بلٹی اور ادائیگی کا مکمل ریکارڈ" : "Owner history of all bookings, payments & reversals",
            icon: ShieldCheck,
          },
        ]
      : []),
    {
      href: "/settings",
      label: t.nav.orgAndStaff,
      tip: isUrdu ? "تنظیم کی تفصیل، عملہ، اور پرنٹ لیبلز" : "Organization settings, staff & CSV export",
      icon: Settings,
    },
  ];

  const isMoreRouteActive = moreNav.some((item) => effectivePath.startsWith(item.href));
  const [moreOpen, setMoreOpen] = useState(isMoreRouteActive);

  useEffect(() => {
    if (isMoreRouteActive) {
      setMoreOpen(true);
    }
  }, [isMoreRouteActive]);

  function resolvePendingPageName(href: string | null): string {
    if (!href) return isUrdu ? "صفحہ" : "Page";
    if (href === "/") return t.nav.munshiDesk;
    if (href === "/bilties/new") return isUrdu ? t.nav.newBilty : `New ${labels.bilty}`;
    if (href.startsWith("/bilties/") && href.endsWith("/print")) {
      return isUrdu ? "پرنٹ بلٹی" : `Print ${labels.bilty}`;
    }
    if (href.startsWith("/bilties/")) return isUrdu ? "بلٹی تفصیل" : `${labels.bilty} Details`;
    if (href === "/trips/new") return t.dashboard.dispatchTruck;
    if (href.startsWith("/trips/") && href.endsWith("/print")) {
      return isUrdu ? "پرنٹ چالان" : "Print Challan";
    }
    if (href.startsWith("/trips/")) return isUrdu ? "ٹرپ تفصیل" : "Trip Details";
    if (href === "/payments/new") return t.dashboard.recordPayment;
    if (href.startsWith("/payments/") && href.endsWith("/print")) {
      return isUrdu ? "پرنٹ رسید" : "Print Receipt";
    }
    if (href.startsWith("/khata/")) return isUrdu ? "پارٹی اسٹیٹمنٹ" : "Party Statement";

    const allNav = [...primaryNav, ...moreNav];
    const matched = allNav.find((item) => item.href !== "/" && href.startsWith(item.href));
    return matched?.label ?? (isUrdu ? "صفحہ" : "Page");
  }

  const pendingPageName = resolvePendingPageName(pendingHref);

  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "MS";

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const roleLabel = role === "owner" ? t.common.owner : t.common.clerk;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Instant 0ms Top Progress Bar while navigating */}
      {isNavigating && (
        <div
          aria-hidden="true"
          className="no-print fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-emerald-100 md:left-64"
        >
          <div className="nav-progress-bar h-full w-1/3 rounded-full bg-emerald-600" />
        </div>
      )}

      {/* Desktop Sidebar — Clean Light Slate & Emerald */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/90 bg-white text-slate-900 md:flex">
        <div className="border-b border-slate-100 p-4">
          <div className="flex items-start justify-between gap-2">
            <Tooltip
              content={addaLocation ? `${organizationName} — ${addaLocation}` : organizationName}
              side="right"
              className="min-w-0 flex-1"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <Truck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-bold text-slate-900">
                    {organizationName}
                  </span>
                  {addaLocation && (
                    <p className="truncate text-[11px] text-slate-500">{addaLocation}</p>
                  )}
                </div>
              </div>
            </Tooltip>
            <Tooltip
              content={
                role === "owner"
                  ? isUrdu
                    ? "مالک: مکمل اختیارات (عملہ، ریورسل، ایکسپورٹ)"
                    : "Owner: Full access including staff, reversals & ledger export"
                  : isUrdu
                    ? "منشی / کلرک: بلٹی، روانگی، ڈلیوری، اور عام ادائیگیاں"
                    : "Clerk: Book bilties, dispatch trucks, confirm delivery & record payments"
              }
              side="right"
            >
              <Badge
                variant="outline"
                className={cn(
                  "shrink-0 px-2 py-0.5 text-[11px]",
                  role === "owner"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                )}
              >
                {roleLabel}
              </Badge>
            </Tooltip>
          </div>
          <div className="mt-3">
            <LanguageToggle locale={locale} variant="light" />
          </div>
        </div>

        {/* Easiest action to reach: New Bilty */}
        <div className="p-3">
          <Tooltip
            content={isUrdu ? "نیا مال بک کریں اور بلٹی جاری کریں" : `Create a new ${labels.bilty.toLowerCase()} booking`}
            side="right"
            className="w-full"
          >
            <Button
              asChild
              size="lg"
              className="w-full justify-center rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
            >
              <Link href="/bilties/new" prefetch={true}>
                {pendingHref === "/bilties/new" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusCircle className="h-4 w-4" />
                )}
                {isUrdu ? t.nav.newBilty : `New ${labels.bilty}`}
              </Link>
            </Button>
          </Tooltip>
        </div>

        <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-1">
          {/* 5 Simple Daily Buttons */}
          <div className="space-y-1">
            {primaryNav.map((item) => {
              const active =
                item.href === "/"
                  ? effectivePath === "/"
                  : effectivePath.startsWith(item.href);
              const loadingThis =
                isNavigating &&
                (item.href === "/"
                  ? pendingHref === "/"
                  : pendingHref?.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Tooltip key={item.href} content={item.tip} side="right" className="w-full">
                  <Link
                    href={item.href}
                    prefetch={true}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors",
                      active
                        ? "bg-emerald-50 font-bold text-emerald-800 ring-1 ring-inset ring-emerald-200/80"
                        : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-900"
                    )}
                  >
                    {loadingThis ? (
                      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-emerald-700" />
                    ) : (
                      <Icon
                        className={cn(
                          "h-5 w-5 shrink-0",
                          active ? "text-emerald-700" : "text-slate-400"
                        )}
                      />
                    )}
                    <span className="truncate">{item.label}</span>
                  </Link>
                </Tooltip>
              );
            })}
          </div>

          {/* Collapsible More & Settings Group */}
          <div className="border-t border-slate-100 pt-2.5">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500 transition-colors hover:bg-slate-100/70 hover:text-slate-800"
            >
              <span>{isUrdu ? "مزید اور سیٹنگز" : "More & Settings"}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform duration-150",
                  moreOpen && "rotate-180"
                )}
              />
            </button>

            {moreOpen && (
              <div className="mt-1 space-y-0.5">
                {moreNav.map((item) => {
                  const active = effectivePath.startsWith(item.href);
                  const loadingThis =
                    isNavigating && Boolean(pendingHref?.startsWith(item.href));
                  const Icon = item.icon;
                  return (
                    <Tooltip key={item.href} content={item.tip} side="right" className="w-full">
                      <Link
                        href={item.href}
                        prefetch={true}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200/80"
                            : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                        )}
                      >
                        {loadingThis ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-700" />
                        ) : (
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              active ? "text-emerald-700" : "text-slate-400"
                            )}
                          />
                        )}
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </Tooltip>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="border-t border-slate-100 bg-slate-50/60 p-3">
          <Tooltip content={`${userName} (${roleLabel})`} side="right" className="mb-1.5 w-full">
            <div className="flex w-full items-center gap-2.5 px-1.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">{userName}</p>
                <p className="truncate text-[11px] text-slate-500">{t.common.karachiTime}</p>
              </div>
            </div>
          </Tooltip>
          <Tooltip
            content={isUrdu ? "اپنے اکاؤنٹ سے سائن آؤٹ کریں" : "Sign out of Trucking Desk"}
            side="right"
            className="w-full"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="w-full justify-start text-slate-500 hover:bg-slate-200/60 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              {t.common.signOut}
            </Button>
          </Tooltip>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 text-slate-900 backdrop-blur md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Truck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{organizationName}</p>
            <p className="truncate text-[11px] text-slate-500">
              {userName} · {roleLabel}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageToggle locale={locale} compact variant="light" />
          <Button
            asChild
            size="sm"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Link href="/bilties/new">
              <PlusCircle className="h-4 w-4" />
              {isUrdu ? t.nav.newBilty : labels.bilty}
            </Link>
          </Button>
          <Tooltip content={t.common.signOut} side="bottom">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              aria-label={t.common.signOut}
              className="text-slate-500 hover:bg-slate-100 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative md:pl-64">
        {isNavigating && (
          <div
            role="status"
            aria-live="polite"
            className="no-print pointer-events-none fixed left-1/2 top-4 z-40 -translate-x-1/2 md:left-[calc(50%+8rem)]"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-md backdrop-blur">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              <span>
                {isUrdu ? `${pendingPageName} لوڈ ہو رہا ہے...` : `Opening ${pendingPageName}...`}
              </span>
            </div>
          </div>
        )}
        <div
          className={cn(
            "mx-auto max-w-6xl px-4 py-5 transition-opacity duration-150 sm:px-6 lg:px-8",
            isNavigating && "pointer-events-none opacity-60"
          )}
        >
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 py-1.5 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] backdrop-blur md:hidden">
        {[
          { href: "/", label: t.nav.deskShort, icon: Home },
          { href: "/bilties", label: isUrdu ? t.nav.bilties : labels.bilties, icon: ClipboardList },
          { href: "/trips", label: t.nav.tripsShort, icon: Truck },
          { href: "/payments", label: t.nav.payShort, icon: Banknote },
          { href: "/cashbook", label: t.nav.cashShort, icon: Wallet },
        ].map((item) => {
          const active =
            item.href === "/" ? effectivePath === "/" : effectivePath.startsWith(item.href);
          const loadingThis =
            isNavigating &&
            (item.href === "/" ? pendingHref === "/" : pendingHref?.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium",
                active ? "text-emerald-700" : "text-slate-500"
              )}
            >
              {loadingThis ? (
                <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
              ) : (
                <Icon className="h-5 w-5" />
              )}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
