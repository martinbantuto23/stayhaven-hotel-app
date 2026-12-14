export type BookingStatus = 'pending' | 'approved' | 'completed' | 'cancelled';

export interface StayRecord {
  room_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  checked_in_at?: string | null;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = Date.parse(checkIn + 'T00:00:00Z');
  const end = Date.parse(checkOut + 'T00:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 86400000);
}

export function calculateTotal(pricePerNight: number, nights: number) {
  if (!Number.isFinite(pricePerNight) || !Number.isInteger(nights) || pricePerNight <= 0 || nights < 1) {
    throw new Error('A positive nightly rate and stay length are required');
  }
  const subtotal = Math.round(pricePerNight * nights * 100) / 100;
  const serviceFee = Math.round(subtotal * 0.12 * 100) / 100;
  return { subtotal, serviceFee, total: Math.round((subtotal + serviceFee) * 100) / 100 };
}

export function overlaps(aIn: string, aOut: string, bIn: string, bOut: string): boolean {
  return aIn < bOut && aOut > bIn;
}

export function unitsLeft(roomId: string, totalUnits: number, stays: StayRecord[], checkIn: string, checkOut: string): number {
  if (nightsBetween(checkIn, checkOut) < 1) throw new Error('Choose valid dates');
  const occupied = stays.filter((stay) => stay.room_id === roomId &&
    (stay.status === 'pending' || stay.status === 'approved') &&
    overlaps(stay.check_in, stay.check_out, checkIn, checkOut)).length;
  return Math.max(0, totalUnits - occupied);
}

export function effectiveBookingStatus(stay: StayRecord, today: string): BookingStatus {
  if (stay.check_out <= today && stay.status === 'approved') return 'completed';
  if (stay.check_out <= today && stay.status === 'pending') return 'cancelled';
  return stay.status;
}

export function canApprove(stay: StayRecord, today: string): boolean {
  return stay.status === 'pending' && !stay.checked_in_at && today < stay.check_out;
}

export function canCancel(stay: StayRecord, today: string): boolean {
  return (stay.status === 'pending' || stay.status === 'approved') &&
    !stay.checked_in_at && today < stay.check_in;
}

export function canCheckIn(stay: StayRecord, today: string): boolean {
  return stay.status === 'approved' && !stay.checked_in_at &&
    today >= stay.check_in && today < stay.check_out;
}
