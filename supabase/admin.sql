-- StayHaven admin extension
-- Run AFTER schema.sql and seed.sql in the Supabase SQL Editor.
-- This file is safe to run again when updating an existing project.

-- Membership is stored separately from profiles, so guests cannot promote
-- themselves by editing their own profile row.
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

DROP POLICY IF EXISTS "Admins read own membership" ON public.admin_users;
CREATE POLICY "Admins read own membership"
  ON public.admin_users FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.is_stayhaven_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_stayhaven_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_stayhaven_admin() TO authenticated;

-- Guests may read the catalog; only verified admins can change it.
DROP POLICY IF EXISTS "Admins insert hotels" ON public.hotels;
CREATE POLICY "Admins insert hotels" ON public.hotels
  FOR INSERT TO authenticated WITH CHECK (public.is_stayhaven_admin());
DROP POLICY IF EXISTS "Admins update hotels" ON public.hotels;
CREATE POLICY "Admins update hotels" ON public.hotels
  FOR UPDATE TO authenticated
  USING (public.is_stayhaven_admin()) WITH CHECK (public.is_stayhaven_admin());
DROP POLICY IF EXISTS "Admins insert rooms" ON public.rooms;
CREATE POLICY "Admins insert rooms" ON public.rooms
  FOR INSERT TO authenticated WITH CHECK (public.is_stayhaven_admin());
DROP POLICY IF EXISTS "Admins update rooms" ON public.rooms;
CREATE POLICY "Admins update rooms" ON public.rooms
  FOR UPDATE TO authenticated
  USING (public.is_stayhaven_admin()) WITH CHECK (public.is_stayhaven_admin());

-- SECURITY FIX: The original guest INSERT/UPDATE policies allowed clients to
-- set prices or edit other protected booking fields. Booking creation must use
-- create_booking_safe(), and cancellation must use cancel_booking_safe().
DROP POLICY IF EXISTS "Users create own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users update own bookings" ON public.bookings;

DROP POLICY IF EXISTS "Admins view all bookings" ON public.bookings;
CREATE POLICY "Admins view all bookings" ON public.bookings
  FOR SELECT TO authenticated USING (public.is_stayhaven_admin());
DROP POLICY IF EXISTS "Admins update bookings" ON public.bookings;
CREATE POLICY "Admins update bookings" ON public.bookings
  FOR UPDATE TO authenticated
  USING (public.is_stayhaven_admin()) WITH CHECK (public.is_stayhaven_admin());

REVOKE ALL ON FUNCTION public.create_booking_safe(UUID, DATE, DATE, INTEGER, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_safe(UUID, DATE, DATE, INTEGER, TEXT)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_booking_safe(p_booking_id UUID)
RETURNS public.bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_booking FROM public.bookings
  WHERE id = p_booking_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.user_id <> auth.uid() AND NOT public.is_stayhaven_admin() THEN
    RAISE EXCEPTION 'Not authorized to cancel this booking';
  END IF;

  IF v_booking.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed bookings can be cancelled';
  END IF;

  UPDATE public.bookings SET status = 'cancelled'
  WHERE id = p_booking_id RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_booking_safe(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking_safe(UUID) TO authenticated;

-- FIRST ADMIN (run separately in SQL Editor after registering that account):
-- INSERT INTO public.admin_users (user_id)
-- SELECT id FROM auth.users WHERE email = 'your-admin-email@example.com'
-- ON CONFLICT (user_id) DO NOTHING;
-- Never paste the service_role key into a client app or browser.
