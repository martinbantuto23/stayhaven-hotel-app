# Performance Measurement and Optimization

Do not report invented numbers. On the SAME Android phone/emulator and Wi-Fi, capture at least three before/after runs of each scenario, then use median milliseconds and attach screenshots.

| Scenario | How to measure | Before | After |
| --- | --- | --- | --- |
| Cold start to Explore content | Android Studio profiler / React Native DevTools | Not measured | Not measured |
| Explore scroll 6+ hotels | React Native performance monitor / dropped frames | Not measured | Not measured |
| Hotel catalog query | Supabase Dashboard query inspector or Performance Advisor | Not measured | Not measured |
| Date availability RPC | Time `room_availability()` in SQL Editor EXPLAIN ANALYZE | Not measured | Not measured |
| Booking confirmation RPC | Measure `create_booking_safe()` test-project request latency | Not measured | Not measured |

Optimizations already in the project: FlatList virtualizes the guest hotel and trip lists; search/filter is memoized; Explore selects only card fields rather than fetching descriptions and galleries; workflow.sql replaces the obsolete confirmed-only index with a partial index for active pending/approved bookings; room/date availability is aggregated server-side, revealing counts rather than guest bookings. These choices reduce work, but their impact is NOT yet measured. Possible next measured optimizations: memoize hotel rows if rerenders are observable, and tune image sizes/caching. Record actual before/after numbers before claiming a performance score.
