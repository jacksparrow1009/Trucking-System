# Maripur Adda TMS — Goods Transport Management App

A multi-tenant transport management web application built for goods transporters at **Maripur Truck Adda, Karachi, Pakistan** using **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, and **Supabase** (PostgreSQL + Auth + Private Storage).

Designed around the munshi's three everyday questions:
1. **"Where is this party's maal, and which gaari carried it?"**
2. **"How much does this party still owe us?"**
3. **"How much cash should be in the drawer tonight?"**

---

## Key Capabilities

- **Multi-Tenant Private Workspaces**: Independent transport companies share one deployment with strict PostgreSQL Row Level Security (RLS), composite same-office foreign keys `(office_id, id)`, and private per-office Storage folder policies.
- **Individual Logins & Roles (`Owner` / `Clerk`)**:
  - **Clerk (Munshi)**: Book goods (Bilty), dispatch trucks, confirm deliveries, record ordinary receipts/payouts, allocate on-account payments, and close daily cashbooks.
  - **Owner**: All clerk capabilities plus staff management/invitations, office/label customization, linked reversals of posted financial entries, and full office ledger CSV export.
- **Bilty Booking & Printable PDF**: Concurrency-safe per-office bilty numbering (`office_sequences`), inline Quick-Add Party, idempotent saving with form preservation on retry, searchable register (by bilty #, party, gaari #, or date), and browser Print / Save as PDF with editable local labels (`Bilty`, `Gaari Number`, `Party Khata`, `Cashbook`).
- **Per-Trip Arrangements**:
  - **Owned Gaari**: Driver cash advances stay outstanding until supported trip expenses and returned cash settle them (no double counting).
  - **Hired Gaari**: Tracks agreed hire with truck owner (Malik), payments made, and separate Truck Owner Dues.
  - **Commission Only**: Customer pays truck owner directly; only the office's commission enters its accounts.
- **Independent Delivery & Payment Statuses**: Confirm delivery per booking with receiver name, Karachi timestamp, and optional private receipt photo (`delivery-proofs` bucket via signed URLs) while leaving sibling bookings on the same truck open.
- **Exact Integer-Paisa Accounting (`BIGINT`)**: Partial payments, multi-bilty allocations, on-account receipts allocated later without double counting, over-allocation prevention (app + DB trigger), immutable posted payments with Owner-only linked reversals, and nightly Cashbook closing where bank transfers stay out of the cash drawer total.

---

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase (Hosted OR Local)

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

#### Option A — Hosted Supabase Project
1. Create a new project at [supabase.com](https://supabase.com).
2. Copy the Project URL, `anon` public key, and `service_role` key into `.env.local` (keep `SUPABASE_SERVICE_ROLE_KEY` server-side only).
3. Apply the SQL migrations in `supabase/migrations/` in order:
   - `20261202000100_core_schema.sql`
   - `20261202000200_rls_and_storage.sql`
   - `20261202000300_atomic_rpcs.sql`
   - `20261203000100_phase2_ops_and_audit.sql`
   - `20261204000100_rename_office_to_organization.sql`
   (Using `npx supabase db push` or by pasting them into the Supabase SQL Editor.)

#### Option B — Local Supabase (requires Docker Desktop)
```bash
npx supabase start
npx supabase db reset
```
Copy the printed local `API URL`, `anon key`, and `service_role key` into `.env.local`.

### 3. Seed the Acceptance Scenario & Run Live Isolation Verification

Once `.env.local` is configured and migrations are applied:

```bash
# Seeds Office A (complete Checkpoint 2) + Office B and verifies live RLS, storage isolation, and idempotent payment retry
npm run seed

# Or pause Office A at Checkpoint 1 so you can record the Rs 70,000 bank transfer live in the UI:
npm run seed -- --stage1
```

Demo accounts created by `npm run seed` (password: `DemoPassword123!`):
- Office A Owner (`Sindh Star Goods Transport`): `owner-a@sindhstar.example`
- Office A Clerk (`Sindh Star Goods Transport`): `clerk-a@sindhstar.example`
- Office B Owner (`Balochistan Express Cargo`): `owner-b@balochcargo.example`
- Office B Clerk (`Balochistan Express Cargo`): `clerk-b@balochcargo.example`

### 4. Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Automated Tests

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest financial ledger, acceptance scenario, and schema/isolation guardrails
npm run build       # Next.js production build
```
