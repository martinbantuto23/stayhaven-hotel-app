import { supabase } from '@/lib/supabase';

export function dateIn(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export async function loadRoomAvailability(checkIn: string, checkOut: string) {
  const { data, error } = await supabase.rpc('room_availability', {
    p_check_in: checkIn, p_check_out: checkOut,
  });
  if (error) throw new Error(error.message);
  return Object.fromEntries((data || []).map((row: { room_id: string; units_left: number }) =>
    [row.room_id, Number(row.units_left)])) as Record<string, number>;
}
