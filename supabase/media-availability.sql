-- StayHaven photos, availability and guest notifications
-- Run AFTER schema.sql, admin.sql, checkin.sql and workflow.sql.

ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Public read-only inventory totals. No guest names or bookings are exposed.
CREATE OR REPLACE FUNCTION public.room_availability(p_check_in DATE, p_check_out DATE)
RETURNS TABLE(room_id UUID, units_left INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF p_check_in < CURRENT_DATE OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Choose valid future check-in and check-out dates';
  END IF;
  RETURN QUERY
  SELECT r.id,
    CASE WHEN r.is_active AND h.is_active THEN
      GREATEST(0, r.total_units - COUNT(b.id)::INTEGER) ELSE 0 END
  FROM public.rooms r JOIN public.hotels h ON h.id = r.hotel_id
  LEFT JOIN public.bookings b ON b.room_id = r.id
    AND b.status IN ('pending', 'approved')
    AND b.check_in < p_check_out AND b.check_out > p_check_in
  GROUP BY r.id, r.total_units, r.is_active, h.is_active;
END;
$$;
REVOKE ALL ON FUNCTION public.room_availability(DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_availability(DATE, DATE) TO anon, authenticated;

-- Even the security-definer booking RPC cannot book an inactive room/hotel.
CREATE OR REPLACE FUNCTION public.check_active_room_on_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.rooms r JOIN public.hotels h ON h.id = r.hotel_id
    WHERE r.id = NEW.room_id AND h.id = NEW.hotel_id
      AND r.is_active AND h.is_active
  ) THEN RAISE EXCEPTION 'This hotel or suite is unavailable'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS booking_requires_active_room ON public.bookings;
CREATE TRIGGER booking_requires_active_room BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.check_active_room_on_booking();

-- Staff can view booking guest identities. Guests still only see their own row.
DROP POLICY IF EXISTS "Admins view booking guests" ON public.profiles;
CREATE POLICY "Admins view booking guests" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_stayhaven_admin());

-- Small public-read bucket for property photography; only staff can upload.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('hotel-images', 'hotel-images', TRUE, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = TRUE, file_size_limit = 5242880,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Staff upload property photos" ON storage.objects;
CREATE POLICY "Staff upload property photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'hotel-images' AND public.is_stayhaven_admin());
DROP POLICY IF EXISTS "Staff read property photos" ON storage.objects;
CREATE POLICY "Staff read property photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'hotel-images' AND public.is_stayhaven_admin());

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx
ON public.notifications (user_id, created_at DESC);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Guests read own notifications" ON public.notifications;
CREATE POLICY "Guests read own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Guests mark own notifications read" ON public.notifications;
CREATE POLICY "Guests mark own notifications read" ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
REVOKE UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_booking_decision()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status IN ('approved', 'cancelled', 'completed') THEN
    INSERT INTO public.notifications (user_id, booking_id, title, body)
    VALUES (NEW.user_id, NEW.id,
      CASE NEW.status WHEN 'approved' THEN 'Your stay is approved'
        WHEN 'completed' THEN 'Your stay is complete'
        ELSE 'Reservation cancelled' END,
      CASE NEW.status WHEN 'approved' THEN 'Your booking ' || NEW.confirmation_code || ' was approved. Your QR pass is ready in Trips.'
        WHEN 'completed' THEN 'Your stay ' || NEW.confirmation_code || ' has moved to your archive.'
        ELSE 'Booking ' || NEW.confirmation_code || ' was cancelled.' END);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS booking_decision_notification ON public.bookings;
CREATE TRIGGER booking_decision_notification AFTER UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.notify_booking_decision();

-- Enable Realtime on notifications if possible; the app also reloads on focus.
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object OR undefined_object OR insufficient_privilege THEN
  RAISE NOTICE 'Realtime publication was not changed; focus refresh still works';
END $$;
