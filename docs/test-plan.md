# Test Plan and Results Record

## Automated, runnable now

From each app folder, run `npm run typecheck`, `npm test`, and `npx expo export --platform android`. The unit tests use Node's test runner through tsx. Save terminal screenshots and the exact date, commit SHA, Node version and totals. GitHub Actions runs the same checks on both projects; link the green job.

## Manual UI test cases (record ACTUAL result)

| ID | Scenario | Expected | Actual / screenshot |
| --- | --- | --- | --- |
| UI-01 | Guest app without .env | Friendly configuration screen, not a crash | Not yet recorded |
| UI-02 | Register guest and sign out/in | Session persists and Profile displays correct name | Not yet recorded |
| UI-03 | Search/filter hotel, view uploaded photo | Correct active hotel and suite detail | Not yet recorded |
| UI-04 | Pick date range with no inventory | Fully booked; reservation button disabled | Not yet recorded |
| UI-05 | Request room with availability | Pending booking, server-calculated price | Not yet recorded |
| UI-06 | Staff signs in with non-admin account | Access denied | Not yet recorded |
| UI-07 | Admin approves Pending | Guest sees Approved + notification on focus | Not yet recorded |
| UI-08 | Admin uploads JPEG/PNG/WebP | Photo persists in Storage and catalog; guest sees it | Not yet recorded |
| UI-09 | Guest presents QR; staff scans during stay | One check-in succeeds; second scan rejected | Not yet recorded |
| UI-10 | Cancel request with prompt | No action until confirmation; unavailable after check-in | Not yet recorded |
| UI-11 | Past Approved stay after scheduled job | Completed Archive, notification created | Not yet recorded |

## Integration testing

Use a SEPARATE Supabase test project. Run the SQL files in README order and create two guests plus one admin. The optional read-only integration runner is `npm run test:integration`; it requires TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY, TEST_GUEST_A_EMAIL/PASSWORD, TEST_GUEST_B_EMAIL/PASSWORD and TEST_ADMIN_EMAIL/PASSWORD as environment variables. On Windows Command Prompt, set each using `set TEST_SUPABASE_URL=https://...` (do not commit passwords). The script fails explicitly when credentials are missing; it is not part of the normal unit suite or CI. Record the A/B/admin results in `docs/security-verification.md`. Continue manual Storage-write and device tests: passing unit/read-only integration tests alone does not verify all RLS, file permissions or concurrent booking behaviour. Never use a production database for destructive tests.
