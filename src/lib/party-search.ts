import type { Party } from "@/lib/types";

export function filterPartiesByQuery(parties: Party[], rawQuery: string): Party[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return parties;
  return parties.filter((p) => {
    const name = p.name.toLowerCase();
    const city = (p.city ?? "").toLowerCase();
    const phone = (p.phone ?? "").toLowerCase();
    const type = p.party_type.replace("_", " ").toLowerCase();
    return name.includes(q) || city.includes(q) || phone.includes(q) || type.includes(q);
  });
}
