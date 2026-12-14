-- ============================================================================
-- StayHaven Hotel Reservation — Supabase PostgreSQL Schema
-- Includes: Tables, Indexes, Row Level Security (RLS), Auth Trigger,
-- and Atomic Booking RPC (prevents double-booking & price tampering)
-- ============================================================================

-- 1. PROFILES (extends auth.users automatically on signup)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  membership_tier TEXT DEFAULT 'Voyager Member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. HOTELS (publicly readable catalog)
CREATE TABLE IF NOT EXISTS public.hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  address TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Coastal', 'Courtyard', 'Alpine', 'Tropical', 'Wellness')),
  description TEXT NOT NULL,
  cover_image TEXT NOT NULL,
  gallery TEXT[] NOT NULL DEFAULT '{}',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.80,
  review_count INTEGER NOT NULL DEFAULT 0,
  price_per_night NUMERIC(10,2) NOT NULL CHECK (price_per_night > 0),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  check_in_time TEXT NOT NULL DEFAULT '15:00',
  check_out_time TEXT NOT NULL DEFAULT '11:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ROOMS (belongs to a hotel)
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  bed_type TEXT NOT NULL,
  max_guests INTEGER NOT NULL CHECK (max_guests >= 1),
  size_sqm INTEGER NOT NULL CHECK (size_sqm > 0),
  price_per_night NUMERIC(10,2) NOT NULL CHECK (price_per_night > 0),
  image_url TEXT NOT NULL,
  features TEXT[] NOT NULL DEFAULT '{}',
  total_units INTEGER NOT NULL DEFAULT 2 CHECK (total_units >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. BOOKINGS (owned by authenticated user)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  confirmation_code TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nights INTEGER NOT NULL CHECK (nights >= 1),
  guests INTEGER NOT NULL CHECK (guests >= 1),
  subtotal NUMERIC(10,2) NOT NULL,
  service_fee NUMERIC(10,2) NOT NULL,
  total_price NUMERIC(10,2) NOT NULL,
  special_requests TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_stay_dates CHECK (check_out > check_in)
);

-- 5. FAVORITES (saved hotels per user)
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, hotel_id)
);

-- PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_hotels_category ON public.hotels(category);
CREATE INDEX IF NOT EXISTS idx_rooms_hotel_id ON public.rooms(hotel_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON public.bookings(room_id, check_in, check_out) WHERE status = 'confirmed';
CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON public.favorites(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- Hotels & Rooms: readable by anyone (including unauthenticated browsers)
DROP POLICY IF EXISTS "Hotels are publicly readable" ON public.hotels;
CREATE POLICY "Hotels are publicly readable"
  ON public.hotels FOR SELECT USING (true);

DROP POLICY IF EXISTS "Rooms are publicly readable" ON public.rooms;
CREATE POLICY "Rooms are publicly readable"
  ON public.rooms FOR SELECT USING (true);

-- Profiles: users read/edit only their own row
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile"
  ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Bookings: users manage only their own reservations
DROP POLICY IF EXISTS "Users view own bookings" ON public.bookings;
CREATE POLICY "Users view own bookings"
  ON public.bookings FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create own bookings" ON public.bookings;
CREATE POLICY "Users create own bookings"
  ON public.bookings FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own bookings" ON public.bookings;
CREATE POLICY "Users update own bookings"
  ON public.bookings FOR UPDATE USING (auth.uid() = user_id);

-- Favorites: users manage only their own saved list
DROP POLICY IF EXISTS "Users view own favorites" ON public.favorites;
CREATE POLICY "Users view own favorites"
  ON public.favorites FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users add own favorites" ON public.favorites;
CREATE POLICY "Users add own favorites"
  ON public.favorites FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own favorites" ON public.favorites;
CREATE POLICY "Users delete own favorites"
  ON public.favorites FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- AUTO-CREATE PROFILE TRIGGER ON USER SIGN UP
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- ATOMIC BOOKING RPC (Prevents double-booking & recalculates price server-side)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_booking_safe(
  p_room_id UUID,
  p_check_in DATE,
  p_check_out DATE,
  p_guests INTEGER,
  p_special_requests TEXT DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room public.rooms%ROWTYPE;
  v_overlapping INTEGER;
  v_nights INTEGER;
  v_subtotal NUMERIC(10,2);
  v_fee NUMERIC(10,2);
  v_total NUMERIC(10,2);
  v_code TEXT;
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to book a room';
  END IF;

  IF p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Check-out date must be after check-in date';
  END IF;

  -- Lock the room row to prevent race conditions during concurrent checkouts
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF p_guests < 1 OR p_guests > v_room.max_guests THEN
    RAISE EXCEPTION 'Guest count exceeds maximum capacity (% guests)', v_room.max_guests;
  END IF;

  -- Count overlapping confirmed bookings
  SELECT COUNT(*) INTO v_overlapping
  FROM public.bookings
  WHERE room_id = p_room_id
    AND status = 'confirmed'
    AND check_in < p_check_out
    AND check_out > p_check_in;

  IF v_overlapping >= v_room.total_units THEN
    RAISE EXCEPTION 'Selected dates are sold out for this suite';
  END IF;

  v_nights := (p_check_out - p_check_in);
  v_subtotal := ROUND(v_nights * v_room.price_per_night, 2);
  v_fee := ROUND(v_subtotal * 0.12, 2);
  v_total := v_subtotal + v_fee;
  v_code := 'SH-' || LPAD((FLOOR(RANDOM() * 90000) + 10000)::TEXT, 5, '0');

  INSERT INTO public.bookings (
    confirmation_code, user_id, hotel_id, room_id,
    check_in, check_out, nights, guests,
    subtotal, service_fee, total_price, special_requests, status
  )
  VALUES (
    v_code, v_user_id, v_room.hotel_id, v_room.id,
    p_check_in, p_check_out, v_nights, p_guests,
    v_subtotal, v_fee, v_total, COALESCE(p_special_requests, ''), 'confirmed'
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;
