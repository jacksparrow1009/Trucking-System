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

  const navItems = [
    { href: "/", label: t.nav.munshiDesk, icon: Home },
    { href: "/bilties", label: isUrdu ? t.nav.bilties : labels.bilties, icon: ClipboardList },
    { href: "/trips", label: t.nav.dispatchDelivery, icon: Truck },
    { href: "/khata", label: isUrdu ? t.nav.partyKhata : labels.partyKhata, icon: BookOpen },
    { href: "/payments", label: t.nav.payments, icon: Banknote },
    { href: "/cashbook", label: isUrdu ? t.nav.cashbook : labels.cashbook, icon: Wallet },
    { href: "/trucks", label: t.nav.trucks, icon: CarFront },
    { href: "/parties", label: t.nav.parties, icon: Users },
    ...(role === "owner" ? [{ href: "/audit", label: t.nav.auditLog, icon: ShieldCheck }] : []),
    { href: "/settings", label: t.nav.orgAndStaff, icon: Settings },
  ];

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
      {/* Desktop Sidebar (uses logical start-0 / border-e so RTL flips automatically) */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e bg-card md:flex">
        <div className="border-b p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-base font-bold text-foreground">{organizationName}</span>
            <Badge variant={role === "owner" ? "default" : "secondary"} className="shrink-0">
              {roleLabel}
            </Badge>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{addaLocation}</p>
          {organizations.length > 1 && (
            <select
              aria-label="Switch transport organization"
              value={activeOrganizationId}
              onChange={(e) => handleSwitchOrganization(e.target.value)}
              className="mt-2 h-8 w-full rounded border bg-background px-2 text-xs"
            >
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.role})
                </option>
              ))}
            </select>
          )}
          <div className="mt-3">
            <LanguageToggle locale={locale} />
          </div>
        </div>

        {/* Easiest action to reach: New Bilty */}
        <div className="p-3">
          <Button asChild size="lg" className="w-full justify-center shadow-md">
            <Link href="/bilties/new">
              <PlusCircle className="h-5 w-5" />
              {isUrdu ? t.nav.newBilty : `New ${labels.bilty}`}
            </Link>
          </Button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <div className="mb-2 px-2">
            <p className="truncate text-xs font-semibold text-foreground">{userName}</p>
            <p className="text-[11px] text-muted-foreground">{t.common.karachiTime}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="w-full justify-start text-muted-foreground hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            {t.common.signOut}
          </Button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-card px-3 py-2.5 md:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-foreground">{organizationName}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {userName} · {roleLabel}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageToggle locale={locale} compact />
          <Button asChild size="sm">
            <Link href="/bilties/new">
              <PlusCircle className="h-4 w-4" />
              {isUrdu ? t.nav.newBilty : labels.bilty}
            </Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label={t.common.signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content (uses logical md:ps-64 for RTL support) */}
      <main className="md:ps-64">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card py-1.5 md:hidden">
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
                active ? "text-primary" : "text-muted-foreground"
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
