import { requireOrganizationContext } from "@/lib/org-context";
import { AppShell } from "@/components/app-shell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireOrganizationContext();

  return (
    <AppShell
      organizationName={ctx.organization.name}
      addaLocation={ctx.organization.adda_location}
      userName={ctx.membership.full_name}
      role={ctx.role}
      labels={ctx.labels}
      locale={ctx.locale}
      t={ctx.t}
      organizations={ctx.memberships.map((m) => ({
        id: m.organization_id,
        name: m.organization.name,
        role: m.role,
      }))}
      activeOrganizationId={ctx.organization.id}
    >
      {children}
    </AppShell>
  );
}
