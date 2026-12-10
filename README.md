# HospitalOS — Enterprise HMS, EMR/EHR, CRM & Healthcare ERP

**HospitalOS** is a multi-tenant, production-oriented Hospital Management System, Electronic Medical Records (EMR/EHR), Healthcare CRM, and Hospital ERP designed for Indian hospitals, multi-speciality centres, nursing homes, and clinics.

## Architecture & Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, TanStack Table, Recharts, Zod.
- **Backend**: Modular REST APIs (`src/app/api/v1/*`) in TypeScript with server-side Zod validation, atomic PostgreSQL transactions, and immutable audit logging.
- **Database**: PostgreSQL (`db/migrations/001_initial_schema.sql` & `prisma/schema.prisma`).
  - **Local & Serverless Runtime**: Runs real PostgreSQL via `@electric-sql/pglite` when `DATABASE_URL` is unset, and automatically switches to `pg.Pool` whenever `DATABASE_URL` (e.g., Supabase Free Plan PostgreSQL) is configured.

## Security & RBAC

- Salted `crypto.scryptSync` password hashing and HMAC-SHA256 signed HTTP-only session cookies (`hospitalos_session`).
- Server-side RBAC enforcement (`requireAuth(module, action)`) on every API route.
- Account lockout after 5 consecutive failed logins.
- Immutable `audit_logs` and double-entry `ledger_entries`.
- Synthetic demo data only (no real patient records).

### Synthetic Demo Credentials

- **Super Admin**: `admin@hospitalos.in` / `Admin@123`
- **Doctor (Cardiology)**: `dr.sharma@hospitalos.in` / `Doctor@123`
- **Nursing Officer**: `nurse.priya@hospitalos.in` / `Nurse@123`
- **Front Desk**: `desk@hospitalos.in` / `Desk@123`
- **Pharmacist**: `pharma@hospitalos.in` / `Pharma@123`
- **Lab Technician**: `lab@hospitalos.in` / `Lab@123`
- **Billing & TPA**: `billing@hospitalos.in` / `Billing@123`

## Running Locally

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Deploying Permanently with Supabase (Free Plan) + Vercel

1. Create a free project on [Supabase](https://supabase.com).
2. Open **Connect** (top bar) → **Connection String** → select **Session pooler** or **Transaction pooler** (URI with `*.pooler.supabase.com`, **not** direct `db.*.supabase.co`).
3. Copy the URI and replace `[YOUR-PASSWORD]` with your Supabase database password.
4. In **Vercel → Project → Settings → Environment Variables**, add:
   - `DATABASE_URL` = your Supabase Pooler URI
   - `HOSPITALOS_SESSION_SECRET` = a random 32+ character string
5. **Redeploy** on Vercel. On the first request, HospitalOS automatically creates all tables and seeds the demo hospital in Supabase, and persists all changes permanently.
6. Verify at `/api/v1/health` or inside **Settings** (`Connected to External PostgreSQL (Persistent)`).
