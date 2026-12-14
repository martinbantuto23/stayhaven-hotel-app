export type HotelCategory =
  | 'All'
  | 'Coastal'
  | 'Courtyard'
  | 'Alpine'
  | 'Tropical'
  | 'Wellness';

export interface Hotel {
  id: string;
  name: string;
  slug: string;
  city: string;
  country: string;
  address: string;
  category: Exclude<HotelCategory, 'All'>;
  description: string;
  cover_image: string;
  gallery: string[];
  amenities: string[];
  rating: number;
  review_count: number;
  price_per_night: number;
  featured: boolean;
  is_active?: boolean;
  check_in_time: string;
  check_out_time: string;
  created_at?: string;
}

export type HotelSummary = Pick<Hotel,
  'id' | 'name' | 'city' | 'country' | 'category' | 'cover_image' |
  'rating' | 'review_count' | 'price_per_night' | 'featured' | 'is_active'>;

export interface Room {
  id: string;
  hotel_id: string;
  name: string;
  bed_type: string;
  max_guests: number;
  size_sqm: number;
  price_per_night: number;
  image_url: string;
  features: string[];
  total_units: number;
  is_active?: boolean;
}

export type BookingStatus = 'pending' | 'approved' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  confirmation_code: string;
  check_in_token?: string;
  checked_in_at?: string | null;
  user_id: string;
  hotel_id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  subtotal: number;
  service_fee: number;
  total_price: number;
  special_requests: string;
  status: BookingStatus;
  created_at: string;
  hotels?: Pick<Hotel, 'id' | 'name' | 'city' | 'country' | 'cover_image' | 'check_in_time' | 'check_out_time'>;
  rooms?: Pick<Room, 'id' | 'name' | 'bed_type'>;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  membership_tier: string;
  created_at: string;
}

export interface GuestNotification {
  id: string;
  user_id: string;
  booking_id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface RoomAvailability {
  room_id: string;
  units_left: number;
}
