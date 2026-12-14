# StayHaven Architecture

Guest Expo app (root) and Staff Expo app (admin-app/) are separate builds and logins against ONE Supabase project. Guest booking and check-in flows are deliberately unavailable from the staff UI. Guest identity is readable by staff only through a database RLS policy.

```mermaid
erDiagram
  auth_users ||--|| profiles : has
  auth_users ||--o| admin_users : grants_staff_role
  auth_users ||--o{ bookings : owns
  hotels ||--o{ rooms : contains
  hotels ||--o{ bookings : booked_at
  rooms ||--o{ bookings : booked_as
  bookings ||--o{ notifications : creates
  auth_users ||--o{ favorites : saves
  hotels ||--o{ favorites : saved_by
```

Guest flow: sign up/sign in -> browse active hotels -> query room_availability(date range) -> create_booking_safe RPC (Pending; inventory held; fee computed by PostgreSQL) -> staff review_booking RPC (Approved/Cancelled) -> booking_decision_notification trigger -> guest inbox and Trips -> QR check-in token -> admin verify_booking_check_in RPC (one use on valid date) -> pg_cron archive_completed_bookings -> Completed Archive.

Staff photos: expo-image-picker -> base64-arraybuffer -> Supabase Storage hotel-images bucket (admin upload policy) -> public image URL stored in hotels.cover_image or rooms.image_url -> guests see images. Existing sample photos are external URLs; new uploads use the bucket.

Run schema.sql -> seed.sql -> admin.sql -> checkin.sql -> workflow.sql -> media-availability.sql. Enable pg_cron extension and run workflow-cron.sql to persist Completed states. See README for Windows .env setup and separate app commands.
