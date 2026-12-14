# Security Verification (run in a separate Supabase test project)

RLS is enabled in the SQL scripts. Merely having policies is NOT proof they work. Create Guest A, Guest B and Staff Admin as three distinct Supabase Auth accounts. Register Staff Admin in public.admin_users with SQL Editor; do not add a role to a user-editable profile field.

Run `npm run test:integration` with TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY and credentials for Guest A, Guest B and Staff Admin. This read-only test verifies cross-user profile/booking/notification visibility, admin profile access and rejection of guest review/scan RPCs. It does NOT test Storage upload permissions or direct booking writes: verify those manually in the isolated test project and record actual outcomes below.

| Test identity | Action | Expected / actual evidence |
| --- | --- | --- |
| Anonymous | SELECT public.hotels and public.rooms | Catalog readable, booking/notification/profile rows hidden. Record SQL/API output. |
| Guest A | SELECT Guest B profile, bookings and notifications | No Guest B rows; record query and result. |
| Guest A | INSERT fake booking with zero total or UPDATE own status to approved | RLS denies direct write; request must go through create_booking_safe(). |
| Guest A | Upload to hotel-images Storage | Denied. Do not use service_role to test guest rights. |
| Guest A | Call review_booking() or verify_booking_check_in() | Denied. |
| Admin | SELECT booking guest profile, approve request, upload property photo | Allowed; record guest name/email and approved row. |
| Guest B | Read Guest A notification | Denied; each user can mark only own notifications read. |
| Admin | Scan pending, expired, cancelled or already used QR token | Rejected; valid approved in-date token succeeds once. |

Before pushing, run `git status` and confirm neither `.env` nor `node_modules` is staged. The publishable/anon key is intentionally embedded in the app; authorization is enforced by Supabase RLS. NEVER put the service_role or secret key in a client app. Save your actual test results and screenshots in a private submission; avoid real guest emails in a public repo.
