# Assessment Evidence Checklist (100 points)

This file is a work plan, not a claim of an exemplary grade. Collect actual screenshots, commands, device logs and GitHub links. The local unit tests do NOT prove Supabase RLS or production EAS builds.

| Rubric | Weight | Source evidence in this repository | Evidence YOU must capture |
| --- | ---: | --- | --- |
| Testing strategy | 15 | `tests/*.test.ts`, `npm test`, `docs/test-plan.md` | Save a dated test run, device screenshots and a separate test-project integration result. |
| Debugging | 15 | `docs/debugging-log.md` | Add your own reproduced symptoms, logs, root causes and verification screenshots. |
| Security/RLS | 15 | `supabase/*.sql`, `docs/security-verification.md` | Test with 2 guest accounts + 1 admin and record pass/fail; confirm .env ignored. |
| Performance | 10 | FlatList on Explore/Trips; indexed booking dates; `docs/performance.md` | Measure before/after list and query timings on the same device. |
| Documentation | 10 | README, `admin-app/README.md`, `docs/architecture.md` | Demonstrate a fresh install from the instructions and fix gaps. |
| Version control | 10 | .gitignore, GitHub Actions workflows | Push real commits, create a feature branch and merge via pull request. Do not invent history. |
| EAS deployment | 15 | `eas.json` in each app, icons, splash assets | Configure EAS environments; run dev/preview/production builds and screenshot the EAS build pages. |
| Readiness/demo | 10 | Separate guest/staff apps and working web preview | Record a guest-to-admin-to-QR demonstration; document remaining limitations. |

Suggested presentation: (1) guest registers, (2) views availability, (3) requests room, (4) admin sees guest name/email and approves, (5) guest receives in-app notification and opens QR, (6) staff scans on a valid date, (7) archived booking after checkout, (8) show tests, RLS evidence, CI and EAS build record.

Known limitations: in-app notifications require the guest to open the app to see them (no background OS push); online access is required; payment collection is not implemented; SQL migrations and camera behaviour still need verification against your own test project and devices.
