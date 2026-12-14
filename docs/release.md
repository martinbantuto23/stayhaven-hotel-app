# EAS Build and Release Evidence

The two apps have independent app.json package IDs, icons, splash configuration and eas.json profiles. Their builds are NOT automatically published or verified by adding these files. Only a successful EAS job page and a run on a real device count as build evidence.

## Before building
1. Install Node.js 22.13+ and run npm install in the guest root AND admin-app. Run npm test and npm run typecheck in both.
2. Create two EAS projects under your Expo account: from each project folder, run npx eas-cli login followed by npx eas-cli build:configure. This may add an Expo projectId to that app's app.json; review and commit it. Never reuse one project's ID for the other.
3. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in Expo EAS environments (development, preview and production) for BOTH projects. These values are public client credentials; never use a service_role or secret key. Use a test Supabase project for development/preview and the live project for production. Keep .env out of Git.
4. For native debugging with a development client, run npx expo install expo-dev-client in the app being built, then set developmentClient: true in that app's development eas.json profile. The supplied development profile instead builds a standalone internal APK so the normal Expo Go setup remains unchanged.

## Builds (repeat from inside guest root and admin-app)

```bash
npx eas-cli build --platform android --profile development
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
```

For iOS, use --platform ios on a macOS-compatible setup and configure Apple credentials. Save the EAS build page URL, screenshots, date, commit SHA and install test result for each platform/profile. A successful JavaScript-only Metro export does not prove a native production build. Verify camera permission, QR scan, authentication, Storage upload and back navigation on a physical Android phone. Review app store submission requirements before public release.

## Known release blockers until verified
- Guest and staff migrations must run on your Supabase project; SQL files in Git are not auto-executed.
- pg_cron must be enabled and scheduled for persistent Completed status updates.
- Background OS push notifications and payment collection are NOT implemented. In-app notifications refresh on open/focus.
- Review public image ownership/licensing before production and replace sample photos with your own uploads.
