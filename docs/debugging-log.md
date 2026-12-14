# Debugging and Root Cause Log

These are actual issues reported during development. Add screenshots and verification evidence from YOUR own device/repository before submitting.

| Category | Symptom / evidence | Root cause | Fix in source | Verification to record |
| --- | --- | --- | --- | --- |
| Dependency | Metro failed: required package expo-asset missing | Old Expo template omitted direct dependency | SDK 58 package.json includes expo-asset | Fresh npm install + Android bundle and screenshot |
| Dependency / native | react-native/setup-env missing; npm ERESOLVE | Expo 58/Router 58 mixed with React Native 0.76 | Aligned Expo 58 + RN 0.88 dependencies | npm ls versions, TypeScript and Android bundle |
| Configuration | Red screen: supabaseUrl is required | Missing .env; createClient received empty URL | MissingSetup screen and documented env setup | Screenshot friendly setup screen, then successful sign-in |
| Security | Guest booking INSERT/UPDATE policy could bypass server price calculation | RLS initially allowed client-written booking fields | admin.sql removes guest direct writes; workflow.sql restricts transitions | Test direct write denied as guest in test DB; do not claim until run |
| Functional | Earlier QR image was decorative | No encoded booking token or scanner verification | Random check_in_token, SVG QR, admin-only RPC | Physical staff scan during valid stay; reject replay |

For each new defect record: date, device/OS, commit SHA, reproducible steps, the first error, root cause (not just a guess), changed file, command/test result, and before/after screenshot. Keep API keys and user PII out of screenshots.
