"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  Home,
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
  organizations: Array<{ id: string; name: string; role: StaffRole }>;
  activeOrganizationId: string;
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
  organizations,
  activeOrganizationId,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isUrdu = locale === "ur";

  const opsNav = [
    { href: "/", label: t.nav.munshiDesk, icon: Home },
    { href: "/bilties", label: isUrdu ? t.nav.bilties : labels.bilties, icon: ClipboardList },
    { href: "/trips", label: t.nav.dispatchDelivery, icon: Truck },
  ];

  const accountsNav = [
    { href: "/khata", label: isUrdu ? t.nav.partyKhata : labels.partyKhata, icon: BookOpen },
    { href: "/payments", label: t.nav.payments, icon: Banknote },
    { href: "/cashbook", label: isUrdu ? t.nav.cashbook : labels.cashbook, icon: Wallet },
  ];

  const directoryNav = [
    { href: "/trucks", label: t.nav.trucks, icon: CarFront },
    { href: "/parties", label: t.nav.parties, icon: Users },
    ...(role === "owner" ? [{ href: "/audit", label: t.nav.auditLog, icon: ShieldCheck }] : []),
    { href: "/settings", label: t.nav.orgAndStaff, icon: Settings },
  ];

  const navGroups = [
    { title: isUrdu ? "آپریشنز" : "Operations", items: opsNav },
    { title: isUrdu ? "کھاتہ اور حساب" : "Accounts & Khata", items: accountsNav },
    { title: isUrdu ? "گاڑیاں اور انتظام" : "Fleet & Admin", items: directoryNav },
  ];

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

  async function handleSwitchOrganization(organizationId: string) {
    await fetch("/api/organizations/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organization_id: organizationId }),
    });
    router.refresh();
  }

  const roleLabel = role === "owner" ? t.common.owner : t.common.clerk;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Desktop Sidebar — Clean Light Slate & Emerald */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/90 bg-white text-slate-900 md:flex">
        <div className="border-b border-slate-100 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <Truck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold text-slate-900">
                  {organizationName}
                </span>
                <p className="truncate text-[11px] text-slate-500">{addaLocation}</p>
              </div>
            </div>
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
          </div>
          {organizations.length > 1 && (
            <select
              aria-label="Switch transport organization"
              value={activeOrganizationId}
              onChange={(e) => handleSwitchOrganization(e.target.value)}
              className="mt-3 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.role})
                </option>
              ))}
            </select>
          )}
          <div className="mt-3">
            <LanguageToggle locale={locale} variant="light" />
          </div>
        </div>

        {/* Easiest action to reach: New Bilty */}
        <div className="p-3">
          <Button
            asChild
            size="lg"
            className="w-full justify-center rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
          >
            <Link href="/bilties/new">
              <PlusCircle className="h-4 w-4" />
              {isUrdu ? t.nav.newBilty : `New ${labels.bilty}`}
            </Link>
          </Button>
        </div>

        <nav className="flex-1 space-y-3.5 overflow-y-auto px-3 py-1">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-0.5">
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              {group.items.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200/80"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-emerald-700" : "text-slate-400"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-100 bg-slate-50/60 p-3">
          <div className="mb-1.5 flex items-center gap-2.5 px-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{userName}</p>
              <p className="truncate text-[11px] text-slate-500">{t.common.karachiTime}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="w-full justify-start text-slate-500 hover:bg-slate-200/60 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            {t.common.signOut}
          </Button>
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
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            aria-label={t.common.signOut}
            className="text-slate-500 hover:bg-slate-100 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">{children}</div>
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
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium",
                active ? "text-emerald-700" : "text-slate-500"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
