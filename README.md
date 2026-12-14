# StayHaven — Hotel Reservation App (Expo + React Native + Supabase)

A full-stack boutique hotel reservation mobile & web app built with **Expo SDK 58**, **React Native 0.88**, **Expo Router 58**, **TypeScript**, and **Supabase** (PostgreSQL + Row Level Security + Auth + Atomic Booking RPC). Node.js 22.13+ is required.

The ZIP also includes `docs/StayHaven_Project_Documentation.pdf`, a printable guide covering overview, setup, environment variables, schema/ER relationships, testing, debugging, deployment and known limitations. The editable guidance is in `docs/*.md`.

## Features
- Browse & search luxury boutique hotels with category filters
- Swipeable hotel photo gallery, amenities & live room options
- Interactive date-range picker & guest selector
- Server-side **atomic booking RPC** (`create_booking_safe`) preventing double-booking & client price tampering
- Pending guest requests, admin approval, approved-only QR check-in, daily Completed archive
- Saved / Favorites synced per authenticated user
- My Trips management (Pending / Approved / Archive / Cancelled + cancellation confirmation)
- Email & password authentication with automatic `profiles` creation trigger
- Separate `admin-app/` Expo project with its own login, approvals, archive and staff QR scanner
- Guest reservation QR pass and admin camera scan with one-time, date-validated check-in
- Admin-only Supabase Storage photo uploads, date-based room inventory and guest booking inbox
- Runs on **iOS**, **Android** (via Expo Go), and **Web** (deployable to GitHub Pages)

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

If you downloaded an older copy and get `react-native/setup-env` or `ERESOLVE`, your dependencies may mix Expo SDK 52 and SDK 58. Do not install Metro Runtime 4 in an Expo 58 project or use `--force`. Back up your project and use the SDK 58-aligned `package.json` from the latest ZIP; delete your old `node_modules` and `package-lock.json`, run `npm install`, `npx expo-doctor@latest`, then `npx expo start -c`.

### 2. Configure Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query** and run `supabase/schema.sql`.
3. Open a second query and run `supabase/seed.sql`.
4. Run `supabase/admin.sql` to add database-enforced admin permissions and secure guest cancellation. Register a user in the app, then follow the first-admin SQL comment at the bottom of that file to grant access from SQL Editor. Never place a service_role key in this app.
5. Run `supabase/checkin.sql`, then `supabase/workflow.sql`, then `supabase/media-availability.sql`. The last script creates the property photo bucket, guest notifications, admin guest identity access, active catalog flags and date-based inventory RPC. Existing seed photo URLs continue to work; new photos are uploaded through the admin UI.
6. Enable pg_cron in Supabase Dashboard > Database > Extensions, then run `supabase/workflow-cron.sql`. This persists automatic Completed archive updates each day. Without pg_cron, the UI shows past approved stays as Completed on refresh but the database row stays Approved.
7. Create a real `.env` file beside this app's `package.json`. Copy the template, then REPLACE its sample values with your project's **Project URL** and **public anon/publishable key** (Supabase Dashboard > Project Settings > API / API Keys). Editing `.env.example` alone does not configure the app:
```bash
# macOS / Linux
cp .env.example .env
```
Windows Command Prompt:
```bat
copy .env.example .env
notepad .env
```
Your finished file must contain both `EXPO_PUBLIC_SUPABASE_URL=https://...supabase.co` and `EXPO_PUBLIC_SUPABASE_ANON_KEY=your-real-public-key`. Do not use the database password or service_role/secret key. Stop Expo, then restart with `npx expo start -c` after changing `.env`.

### 3. Run the App
```bash
npx expo start
```
Scan the QR code with **Expo Go** (iOS/Android), or press **`w`** to run on Web.

### Staff App (separate account and app)
Create a SECOND `admin-app/.env` beside `admin-app/package.json` using the same Supabase URL and public key. From Windows Command Prompt inside the `admin-app` folder: `copy .env.example .env` then `notepad .env`. In another terminal:
```bash
cd admin-app
npm install
npx expo start --port 8082
```
See `admin-app/README.md` to grant your registered staff account access through `public.admin_users`. Guest screens contain no admin navigation and the staff app contains no guest booking flow. Guests see an in-app notification on approval or cancellation. This is not a background OS push notification. Guest name/email are visible only to authorized staff. The guest QR pass appears only once a request is Approved. The staff scanner accepts it once on check-in day; a scheduled database job archives Approved stays after checkout. This app does not charge payments.

## Testing and assessment evidence
Use Node.js 22.13+. Run `npm run typecheck` and `npm test` inside the guest root AND inside `admin-app/`. GitHub Actions runs the same checks and Android JavaScript exports in `.github/workflows/verify.yml`. The optional `npm run test:integration` checks guest/admin RLS against a separate test Supabase project after you supply test-only credentials. See `docs/test-plan.md` for manual device cases, `docs/security-verification.md` for three-user RLS checks, `docs/performance.md` for measurement guidance, and `docs/debugging-log.md` for defects. `docs/assessment-evidence.md` maps all eight grading criteria without claiming unperformed tests. Pure unit tests do not replace live Supabase RLS/device testing.

## Native builds with EAS
Both apps include separate `eas.json` development, preview and production profiles and different bundle identifiers. Configure EAS environment variables and project IDs separately for each app. See `docs/release.md`; a Metro bundle or GitHub Pages site does not prove a successful native EAS build.

## Hosting on GitHub Pages (Expo Web)
1. Push this repository to GitHub.
2. Go to **Settings → Secrets and variables → Actions** and add:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. Go to **Settings → Pages → Source** and choose **GitHub Actions**.
4. Every push to `main` triggers `.github/workflows/expo-web.yml` and publishes your live web app!
