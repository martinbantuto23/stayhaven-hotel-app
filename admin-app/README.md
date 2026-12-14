# StayHaven Staff (separate admin app)

This is an independent Expo SDK 58 project. It has its own app name, login, camera and launch command. It does not include guest search, reservation checkout or My Trips. Both apps use the SAME Supabase project; never put your service_role key in either app.

## Setup
1. Run the SQL scripts in the root `supabase/` folder, in order: `schema.sql`, `seed.sql`, `admin.sql`, `checkin.sql`, `workflow.sql`, `media-availability.sql`, then `workflow-cron.sql` after enabling pg_cron in Supabase Dashboard > Database > Extensions. The media script creates the property photo bucket and admin guest identity access.
2. Create a staff email/password user using the guest app registration (or Supabase Auth Dashboard).
3. In Supabase SQL Editor, grant that existing email staff access:
```sql
INSERT INTO public.admin_users (user_id)
SELECT id FROM auth.users WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id) DO NOTHING;
```
4. Create a real `.env` beside THIS admin-app's `package.json` (Windows CMD: `copy .env.example .env` then `notepad .env`). Replace the template values with the same EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY as the guest app. The admin app will display a setup screen if these values are missing.
5. Open a separate terminal:
```bash
cd admin-app
npm install
npx expo start --port 8082
```
Scan this admin-app's QR code with Expo Go on the staff phone, sign in with the approved admin account, review Pending requests, then scan Approved guest passes.

## Verify and build
Run `npm run typecheck` and `npm test` in this admin-app folder. See root `docs/test-plan.md` for physical camera, guest identity and RLS evidence. This app has its own `eas.json`, app icon, splash and unique Android/iOS identifiers. Run `npx eas-cli build:configure` HERE after logging into Expo, set EAS environment variables for this staff app, and use `npx eas-cli build --platform android --profile preview` to make an APK. Do not present a build as successful without its EAS build URL and device test.

## Web hosting
Run `npx expo export --platform web` inside admin-app and deploy its `dist/` folder to a separate HTTPS website (for example, Netlify). Browser camera scanning needs HTTPS and browser BarcodeDetector support; the native Android/iOS scanner is recommended. Protect the site using Supabase Auth and admin_users RLS; hiding the page is not security.
