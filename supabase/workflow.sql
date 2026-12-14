-- StayHaven approval and archive workflow
-- Run AFTER schema.sql, admin.sql and checkin.sql.
-- Safe to re-run. Re-run this LAST if you re-apply older SQL files.

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings ALTER COLUMN status SET DEFAULT 'pending';
UPDATE public.bookings SET status = 'approved' WHERE status = 'confirmed';
ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending', 'approved', 'completed', 'cancelled'));

-- The initial partial index targeted the old confirmed status. Replace it
-- with the statuses now counted by the inventory / overlap queries.
DROP INDEX IF EXISTS public.idx_bookings_room_dates;
CREATE INDEX IF NOT EXISTS idx_bookings_active_room_dates
  ON public.bookings (room_id, check_in, check_out)
  WHERE status IN ('pending', 'approved');
CREATE INDEX IF NOT EXISTS idx_bookings_status_checkout
  ON public.bookings (status, check_out);

-- Only the authenticated admin can approve or cancel a booking. Guests
-- cannot alter financial fields or approve their own requests.
DROP POLICY IF EXISTS "Admins update bookings" ON public.bookings;

CREATE OR REPLACE FUNCTION public.review_booking(
  p_booking_id UUID,
  p_action TEXT
)
RETURNS public.bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF NOT public.is_stayhaven_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF p_action NOT IN ('approved', 'cancelled') THEN
    RAISE EXCEPTION 'Unsupported review action';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF v_booking.checked_in_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot change a checked-in reservation';
  END IF;
  IF p_action = 'approved' AND v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending bookings can be approved';
  END IF;
  IF p_action = 'approved' AND CURRENT_DATE >= v_booking.check_out THEN
    RAISE EXCEPTION 'Cannot approve a stay after checkout';
  END IF;
  IF p_action = 'cancelled' AND v_booking.status NOT IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'Only active bookings can be cancelled';
  END IF;
  IF p_action = 'cancelled' AND CURRENT_DATE >= v_booking.check_in THEN
    RAISE EXCEPTION 'Cannot cancel after check-in date';
  END IF;

  UPDATE public.bookings SET status = p_action WHERE id = p_booking_id
    RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.review_booking(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_booking(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_booking_safe(p_booking_id UUID)
RETURNS public.bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF v_booking.user_id <> auth.uid() AND NOT public.is_stayhaven_admin() THEN
    RAISE EXCEPTION 'Not authorized to cancel this booking';
  END IF;
  IF v_booking.status NOT IN ('pending', 'approved') OR v_booking.checked_in_at IS NOT NULL THEN
    RAISE EXCEPTION 'This booking can no longer be cancelled';
  END IF;
  IF CURRENT_DATE >= v_booking.check_in THEN
    RAISE EXCEPTION 'Cancellation is unavailable from check-in date';
  END IF;
  UPDATE public.bookings SET status = 'cancelled' WHERE id = p_booking_id
    RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_booking_safe(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking_safe(UUID) TO authenticated;

-- New reservations are requests. The room is held while pending so multiple
-- guests cannot overbook the same inventory awaiting approval.
CREATE OR REPLACE FUNCTION public.create_booking_safe(
  p_room_id UUID,
  p_check_in DATE,
  p_check_out DATE,
  p_guests INTEGER,
  p_special_requests TEXT DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_overlap INTEGER;
  v_nights INTEGER;
  v_subtotal NUMERIC(10,2);
  v_fee NUMERIC(10,2);
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_check_in < CURRENT_DATE OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Choose future dates with check-out after check-in';
  END IF;
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found'; END IF;
  IF p_guests < 1 OR p_guests > v_room.max_guests THEN
    RAISE EXCEPTION 'Guest count exceeds room capacity';
  END IF;
  SELECT COUNT(*) INTO v_overlap FROM public.bookings
    WHERE room_id = p_room_id AND status IN ('pending', 'approved')
      AND check_in < p_check_out AND check_out > p_check_in;
  IF v_overlap >= v_room.total_units THEN
    RAISE EXCEPTION 'Selected dates are sold out';
  END IF;

  v_nights := p_check_out - p_check_in;
  v_subtotal := ROUND(v_nights * v_room.price_per_night, 2);
  v_fee := ROUND(v_subtotal * 0.12, 2);
  INSERT INTO public.bookings (
    confirmation_code, user_id, hotel_id, room_id, check_in, check_out,
    nights, guests, subtotal, service_fee, total_price, special_requests, status
  ) VALUES (
    'SH-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 10)),
    auth.uid(), v_room.hotel_id, v_room.id, p_check_in, p_check_out,
    v_nights, p_guests, v_subtotal, v_fee, v_subtotal + v_fee,
    COALESCE(p_special_requests, ''), 'pending'
  ) RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_safe(UUID, DATE, DATE, INTEGER, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_safe(UUID, DATE, DATE, INTEGER, TEXT)
  TO authenticated;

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
  IF NOT public.is_stayhaven_admin() THEN RAISE EXCEPTION 'Admin access required'; END IF;
  SELECT * INTO v_booking FROM public.bookings
    WHERE check_in_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid reservation pass'; END IF;
  IF v_booking.status <> 'approved' THEN
    RAISE EXCEPTION 'Only approved reservations can be checked in';
  END IF;
  IF v_booking.checked_in_at IS NOT NULL THEN
    RAISE EXCEPTION 'This pass has already been used';
  END IF;
  IF CURRENT_DATE < v_booking.check_in OR CURRENT_DATE >= v_booking.check_out THEN
    RAISE EXCEPTION 'Check-in is only available during the booked stay';
  END IF;
  UPDATE public.bookings SET checked_in_at = NOW() WHERE id = v_booking.id
    RETURNING * INTO v_booking;
  SELECT COALESCE(full_name, '') INTO v_guest FROM public.profiles WHERE id = v_booking.user_id;
  SELECT name INTO v_hotel FROM public.hotels WHERE id = v_booking.hotel_id;
  SELECT name INTO v_room FROM public.rooms WHERE id = v_booking.room_id;
  RETURN jsonb_build_object('confirmation_code', v_booking.confirmation_code,
    'guest_name', v_guest, 'hotel_name', v_hotel, 'room_name', v_room,
    'check_in', v_booking.check_in, 'check_out', v_booking.check_out,
    'checked_in_at', v_booking.checked_in_at);
END;
$$;

REVOKE ALL ON FUNCTION public.verify_booking_check_in(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_booking_check_in(UUID) TO authenticated;

-- The job in workflow-cron.sql calls this daily. No guest or admin client
-- may invoke it manually to bypass the booking lifecycle.
CREATE OR REPLACE FUNCTION public.archive_completed_bookings()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_count INTEGER;
BEGIN
  UPDATE public.bookings SET status = 'completed'
    WHERE status = 'approved' AND check_out <= CURRENT_DATE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  UPDATE public.bookings SET status = 'cancelled'
    WHERE status = 'pending' AND check_out <= CURRENT_DATE;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_completed_bookings() FROM PUBLIC, anon, authenticated;
