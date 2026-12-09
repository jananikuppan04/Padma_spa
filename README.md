# Padma Spa — Dual-App Bridal Studio Platform

Two independent, mobile-first Next.js applications sharing a single Supabase backend and `@padma/shared` package for **Padma Spa Bridal Studio, Kanchipuram**.

## Monorepo Structure

```text
apps/
  customer/          Padma Spa — Customer App (http://localhost:3000)
  owner/             Padma Spa Owner — Studio Console (http://localhost:3001)
packages/
  shared/            Shared types, studio constants, validation, Supabase client & sync store
supabase/
  schema.sql         Complete schema, RLS policies, overlap constraint, RPCs & Realtime
  migrations/        Idempotent upgrade migration for existing databases
scripts/
  dev-all.mjs        Starts local dev sync helper + both apps together
  dev-sync-server.mjs Local-only sync daemon when Supabase is offline/unconfigured
  build-capacitor.mjs Static export helper for Android Capacitor packaging
backup/
  pre-restructure/   Original single-app backup taken before restructuring
```

## 1. Prerequisites & Environment Variables

Install **Node.js 20+** and install workspace dependencies from the repository root:

```bash
npm install
```

Copy `.env.example` to `.env` (or `.env.local` inside `apps/customer` and `apps/owner` when deploying independently):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_WHATSAPP_NUMBER=919543102039
```

Never place the Supabase `service_role` key or owner password in source code or `.env` files.

## 2. Supabase Database Setup

1. Open **Supabase → SQL Editor** and run `supabase/schema.sql` (or `supabase/migrations/20261209_dual_app_upgrade.sql` followed by `schema.sql` if upgrading an existing database).
2. In **Authentication → Users**, create the owner account (`email` + strong password).
3. Promote the owner account in SQL Editor:

```sql
update public.profiles
set role = 'owner'
where email = 'OWNER_EMAIL_HERE';
```

## 3. Launch Both Applications Independently

### Option A — Separate terminals (independent run)

Terminal 1 — **Customer App** (`http://localhost:3000`):

```bash
npm run dev:customer
```

Terminal 2 — **Owner App** (`http://localhost:3001`):

```bash
npm run dev:owner
```

*(Optional if testing locally without a live Supabase connection: run `npm run dev:sync` in a third terminal so both localhost apps synchronize bookings, status changes, blocked dates, services, settings and recorded transactions in real time.)*

### Option B — Start everything together

```bash
npm run dev
```

## 4. Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
```

Production start:

```bash
npm run start:customer   # http://localhost:3000
npm run start:owner      # http://localhost:3001
```

## 5. PWA & Android APK (Capacitor)

Both `apps/customer` and `apps/owner` ship separate `manifest.webmanifest`, service workers (`sw.js`), icons (`public/icons/`), and `capacitor.config.ts` (`com.padmaspa.customer` and `com.padmaspa.owner`).

To export static builds for Capacitor Android packaging:

```bash
npm --workspace=@padma/customer run build:capacitor
npm --workspace=@padma/owner run build:capacitor
```

Then inside `apps/customer` (or `apps/owner`), initialize and sync Capacitor Android:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
