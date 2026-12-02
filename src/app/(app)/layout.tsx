import { requireOfficeContext } from "@/lib/office-context";
import { AppShell } from "@/components/app-shell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireOfficeContext();

  return (
    <AppShell
      officeName={ctx.office.name}
      addaLocation={ctx.office.adda_location}
      userName={ctx.membership.full_name}
      role={ctx.role}
      labels={ctx.labels}
      offices={ctx.memberships.map((m) => ({
        id: m.office_id,
        name: m.office.name,
        role: m.role,
      }))}
      activeOfficeId={ctx.office.id}
    >
      {children}
    </AppShell>
  );
}
