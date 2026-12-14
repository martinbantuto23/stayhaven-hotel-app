-- StayHaven guest QR check-in
-- Run AFTER schema.sql and admin.sql, then run workflow.sql LAST.
-- Safe to re-run. The first run fills existing bookings with random tokens.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS check_in_token UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_check_in_token_unique
  ON public.bookings (check_in_token);

-- A QR encodes stayhaven:booking:<random UUID>. The confirmation code is
-- intentionally NOT the QR credential: five digits are too easy to guess.
-- Only an authenticated admin may verify and consume a token. The row lock
-- prevents two staff devices accepting the same pass simultaneously.
CREATE OR REPLACE FUNCTION public.verify_booking_check_in(p_token UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_guest TEXT;
  v_hotel TEXT;
  v_room TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_stayhaven_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  SELECT * INTO v_booking FROM public.bookings
    WHERE check_in_token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid reservation pass';
  END IF;
  IF v_booking.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Reservation is not confirmed';
  END IF;
  IF v_booking.checked_in_at IS NOT NULL THEN
    RAISE EXCEPTION 'This pass has already been used';
  END IF;
  IF CURRENT_DATE < v_booking.check_in OR CURRENT_DATE >= v_booking.check_out THEN
    RAISE EXCEPTION 'Check-in is only available during the booked stay';
  END IF;

  UPDATE public.bookings SET checked_in_at = NOW()
    WHERE id = v_booking.id RETURNING * INTO v_booking;
  SELECT COALESCE(full_name, '') INTO v_guest FROM public.profiles WHERE id = v_booking.user_id;
  SELECT name INTO v_hotel FROM public.hotels WHERE id = v_booking.hotel_id;
  SELECT name INTO v_room FROM public.rooms WHERE id = v_booking.room_id;

  RETURN jsonb_build_object(
    'confirmation_code', v_booking.confirmation_code,
    'guest_name', v_guest,
    'hotel_name', v_hotel,
    'room_name', v_room,
    'check_in', v_booking.check_in,
    'check_out', v_booking.check_out,
    'checked_in_at', v_booking.checked_in_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_booking_check_in(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_booking_check_in(UUID) TO authenticated;
