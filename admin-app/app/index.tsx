import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Colors, Radius } from '@/constants/theme';
import type { Booking, Hotel, Room } from '@/types/database';
import { BookingDatePicker } from '@/components/BookingDatePicker';
import { pickAndUploadPhoto } from '@/lib/uploadPhoto';
import { effectiveBookingStatus } from '@/lib/bookingRules';

type Section = 'Requests' | 'Archive' | 'Hotels' | 'Rooms';

function dateIn(days: number) {
  const d = new Date(); d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export default function AdminScreen() {
  const router = useRouter();
  const { user, signIn, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<Section>('Requests');
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hotelForm, setHotelForm] = useState<Partial<Hotel> | null>(null);
  const [roomForm, setRoomForm] = useState<Partial<Room> | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [guestProfiles, setGuestProfiles] = useState<Record<string, { full_name: string; email: string }>>({});
  const [availability, setAvailability] = useState<Record<string, number>>({});
  const [checkIn, setCheckIn] = useState(() => dateIn(4));
  const [checkOut, setCheckOut] = useState(() => dateIn(7));

  const load = useCallback(async () => {
    setLoading(true);
    if (!user) {
      setAllowed(false);
      setLoading(false);
      return;
    }
    const { data: membership, error } = await supabase
      .from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
    if (error || !membership) {
      setAllowed(false);
      setLoading(false);
      return;
    }
    setAllowed(true);
    const [h, r, b, p] = await Promise.all([
      supabase.from('hotels').select('*').order('name'),
      supabase.from('rooms').select('*').order('name'),
      supabase.from('bookings').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id,full_name,email'),
    ]);
    if (h.error || r.error || b.error || p.error) {
      Alert.alert('Cannot load admin data', h.error?.message || r.error?.message || b.error?.message || p.error?.message);
    }
    setHotels((h.data || []) as Hotel[]);
    setRooms((r.data || []) as Room[]);
    const today = new Date().toISOString().slice(0, 10);
    setBookings(((b.data || []) as Booking[]).map((row) => ({
      ...row,
      status: effectiveBookingStatus(row, today),
    })));
    setGuestProfiles(Object.fromEntries((p.data || []).map((person) => [person.id, { full_name: person.full_name || '', email: person.email || '' }])));
    setLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    if (!allowed || !checkIn || !checkOut) { setAvailability({}); return; }
    supabase.rpc('room_availability', { p_check_in: checkIn, p_check_out: checkOut })
      .then(({ data, error }) => {
        if (error) { Alert.alert('Availability unavailable', error.message); return; }
        setAvailability(Object.fromEntries((data || []).map((row: { room_id: string; units_left: number }) => [row.room_id, row.units_left])));
      });
  }, [allowed, checkIn, checkOut, bookings, rooms]);

  const choosePhoto = async (folder: 'hotels' | 'rooms') => {
    setUploading(true);
    try {
      const publicUrl = await pickAndUploadPhoto(folder);
      if (publicUrl) {
        if (folder === 'hotels') setHotelForm((current) => ({ ...current, cover_image: publicUrl }));
        else setRoomForm((current) => ({ ...current, image_url: publicUrl }));
      }
    } catch (err) {
      Alert.alert('Photo upload failed', err instanceof Error ? err.message : 'Try again.');
    } finally { setUploading(false); }
  };

  const changeStatus = (booking: Booking, action: 'approved' | 'cancelled') => {
    const execute = async () => {
      const { error } = await supabase.rpc('review_booking', { p_booking_id: booking.id, p_action: action });
      if (error) Alert.alert('Review failed', error.message);
      else load();
    };
    if (action === 'cancelled') {
      Alert.alert('Cancel this request?', 'This will release the room and notify staff that the reservation is cancelled.', [
        { text: 'Keep booking', style: 'cancel' },
        { text: 'Confirm cancellation', style: 'destructive', onPress: execute },
      ]);
    } else execute();
  };

  const login = async () => {
    const { error } = await signIn(email, password);
    setAuthError(error || '');
  };

  const saveHotel = async () => {
    if (!hotelForm?.name?.trim() || !hotelForm.city?.trim() || !hotelForm.country?.trim() ||
      !hotelForm.description?.trim() || !hotelForm.cover_image?.startsWith('https://') ||
      !Number(hotelForm.price_per_night)) {
      Alert.alert('Missing fields', 'Enter hotel details, choose a photo, and set a nightly price.');
      return;
    }
    setSaving(true);
    const payload = {
      name: hotelForm.name.trim(), city: hotelForm.city.trim(), country: hotelForm.country.trim(),
      description: hotelForm.description.trim(), cover_image: hotelForm.cover_image.trim(),
      category: hotelForm.category || 'Coastal', price_per_night: Number(hotelForm.price_per_night),
      featured: Boolean(hotelForm.featured), is_active: hotelForm.is_active !== false,
    };
    const result = hotelForm.id
      ? await supabase.from('hotels').update(payload).eq('id', hotelForm.id)
      : await supabase.from('hotels').insert({
          ...payload, slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36),
          address: payload.city + ', ' + payload.country, gallery: [payload.cover_image], amenities: [],
        });
    setSaving(false);
    if (result.error) Alert.alert('Save failed', result.error.message);
    else { setHotelForm(null); load(); }
  };

  const saveRoom = async () => {
    if (!roomForm?.hotel_id || !roomForm.name?.trim() || !roomForm.image_url?.startsWith('https://') ||
      !Number(roomForm.price_per_night) || !Number(roomForm.max_guests) || !Number(roomForm.total_units) ||
      !Number(roomForm.size_sqm)) {
      Alert.alert('Missing fields', 'Select a hotel and enter suite details, photo, rate, guests, units and size.');
      return;
    }
    setSaving(true);
    const payload = {
      hotel_id: roomForm.hotel_id, name: roomForm.name.trim(),
      bed_type: roomForm.bed_type?.trim() || '1 King Bed',
      image_url: roomForm.image_url.trim(),
      price_per_night: Number(roomForm.price_per_night),
      max_guests: Number(roomForm.max_guests), total_units: Number(roomForm.total_units),
      size_sqm: Number(roomForm.size_sqm), is_active: roomForm.is_active !== false,
    };
    const result = roomForm.id
      ? await supabase.from('rooms').update(payload).eq('id', roomForm.id)
      : await supabase.from('rooms').insert({ ...payload, features: [] });
    setSaving(false);
    if (result.error) Alert.alert('Save failed', result.error.message);
    else { setRoomForm(null); load(); }
  };

  const field = (label: string, value: string, onChange: (v: string) => void, numeric = false) => (
    <View style={styles.field} key={label}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} keyboardType={numeric ? 'numeric' : 'default'}
        autoCapitalize="sentences" style={styles.input} placeholder={label} />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.heading}>StayHaven Admin</Text>
        {user && <Pressable onPress={signOut}><Text style={styles.back}>Sign out</Text></Pressable>}
      </View>
      {!user ? (
        <View style={styles.login}><Text style={styles.title}>Staff sign in</Text>
          <Text style={styles.muted}>Use your own account in public.admin_users. Guest booking screens are not part of this app.</Text>
          <TextInput value={email} onChangeText={setEmail} style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Admin email" />
          <TextInput value={password} onChangeText={setPassword} style={styles.input} secureTextEntry placeholder="Password" />
          {!!authError && <Text style={styles.error}>{authError}</Text>}
          <Pressable onPress={login} style={styles.button}><Text style={styles.buttonText}>Sign In</Text></Pressable>
        </View>
      ) : !allowed && !loading ? (
        <View style={styles.center}><Text style={styles.title}>Admin access required</Text>
          <Text style={styles.muted}>Sign in as a member of public.admin_users. Run supabase/admin.sql and grant access in Supabase SQL Editor.</Text>
        </View>
      ) : loading ? <View style={styles.center}><Text style={styles.muted}>Loading operations...</Text></View> : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.muted}>{bookings.filter((b) => b.status === 'pending').length} pending requests · {bookings.filter((b) => b.status === 'approved').length} approved · {bookings.filter((b) => b.status === 'completed').length} archived</Text>
          <Pressable style={styles.scanButton} onPress={() => router.push('/scan')}>
            <Text style={styles.buttonText}>Scan a Guest QR Pass</Text>
          </Pressable>
          <View style={styles.tabs}>
            {(['Requests', 'Archive', 'Hotels', 'Rooms'] as Section[]).map((tab) =>
              <Pressable key={tab} onPress={() => { setSection(tab); setHotelForm(null); setRoomForm(null); }}
                style={[styles.tab, section === tab && styles.tabActive]}>
                <Text style={[styles.tabText, section === tab && styles.tabTextActive]}>{tab}</Text>
              </Pressable>
            )}
          </View>

          {(section === 'Requests' || section === 'Archive') && bookings.filter((b) => section === 'Archive' ? b.status === 'completed' : b.status !== 'completed').map((b) => (
            <View key={b.id} style={styles.row}>
              <Text style={styles.title}>{b.confirmation_code} · {hotels.find((h) => h.id === b.hotel_id)?.name}</Text>
              <Text style={styles.muted}>Guest: {guestProfiles[b.user_id]?.full_name || 'Guest'} · {guestProfiles[b.user_id]?.email || 'Email unavailable'}</Text>
              <Text style={styles.muted}>{b.check_in} to {b.check_out} · ${Number(b.total_price).toLocaleString()}</Text>
              <Text style={styles.status}>Status: {b.status}</Text>
              {b.checked_in_at && <Text style={styles.muted}>Checked in</Text>}
              {section === 'Requests' && !b.checked_in_at && <View style={styles.actions}>
                {b.status === 'pending' && <Pressable onPress={() => changeStatus(b, 'approved')} style={[styles.smallButton, styles.selected]}><Text style={styles.smallText}>Approve</Text></Pressable>}
                {(b.status === 'pending' || b.status === 'approved') && b.check_in > new Date().toISOString().slice(0, 10) && <Pressable onPress={() => changeStatus(b, 'cancelled')} style={styles.smallButton}><Text style={styles.smallText}>Cancel booking</Text></Pressable>}
              </View>}
            </View>
          ))}

          {(section === 'Hotels' || section === 'Rooms') && <View style={styles.form}>
            <Text style={styles.title}>Availability for {checkIn} to {checkOut}</Text>
            <BookingDatePicker checkIn={checkIn} checkOut={checkOut} onChange={(start, end) => { setCheckIn(start); setCheckOut(end); }} />
            <Text style={styles.muted}>Pending and approved reservations hold inventory. Inactive listings show fully booked.</Text>
          </View>}

          {section === 'Hotels' && !hotelForm && <>
            <Pressable style={styles.button} onPress={() => setHotelForm({ category: 'Coastal', price_per_night: 250 })}><Text style={styles.buttonText}>+ Add Hotel</Text></Pressable>
            {hotels.map((h) => <Pressable key={h.id} style={styles.row} onPress={() => setHotelForm(h)}>
              <View style={styles.listRow}><Image source={{ uri: h.cover_image }} style={styles.thumbnail} />
                <View style={{ flex: 1 }}><Text style={styles.title}>{h.name}</Text>
                  <Text style={styles.muted}>{h.city}, {h.country} · ${h.price_per_night}/night</Text>
                  <Text style={styles.status}>{h.is_active === false || rooms.filter((r) => r.hotel_id === h.id).reduce((total, r) => total + (availability[r.id] ?? 0), 0) === 0 ? 'Fully booked / unavailable' : rooms.filter((r) => r.hotel_id === h.id).reduce((total, r) => total + (availability[r.id] ?? 0), 0) + ' suites available'}</Text></View>
                <Text style={styles.edit}>Edit</Text></View>
            </Pressable>)}
          </>}

          {section === 'Hotels' && hotelForm && <View style={styles.form}>
            <Text style={styles.title}>{hotelForm.id ? 'Edit Hotel' : 'Add Hotel'}</Text>
            {field('Hotel name', hotelForm.name || '', (v) => setHotelForm({ ...hotelForm, name: v }))}
            {field('City', hotelForm.city || '', (v) => setHotelForm({ ...hotelForm, city: v }))}
            {field('Country', hotelForm.country || '', (v) => setHotelForm({ ...hotelForm, country: v }))}
            {field('Description', hotelForm.description || '', (v) => setHotelForm({ ...hotelForm, description: v }))}
            <Pressable disabled={uploading} onPress={() => choosePhoto('hotels')} style={styles.smallButton}><Text style={styles.smallText}>{uploading ? 'Uploading photo...' : 'Upload hotel photo from gallery'}</Text></Pressable>
            {!!hotelForm.cover_image && <Image source={{ uri: hotelForm.cover_image }} style={styles.preview} />}
            {field('Price per night', String(hotelForm.price_per_night || ''), (v) => setHotelForm({ ...hotelForm, price_per_night: Number(v) }), true)}
            <Text style={styles.label}>Category</Text><View style={styles.actions}>{(['Coastal', 'Courtyard', 'Alpine', 'Tropical', 'Wellness'] as Hotel['category'][]).map((c) =>
              <Pressable key={c} onPress={() => setHotelForm({ ...hotelForm, category: c })} style={[styles.smallButton, hotelForm.category === c && styles.selected]}><Text style={styles.smallText}>{c}</Text></Pressable>)}</View>
            <Pressable onPress={() => setHotelForm({ ...hotelForm, featured: !hotelForm.featured })}><Text style={styles.muted}>{hotelForm.featured ? '✓' : '○'} Featured in Explore</Text></Pressable>
            <Pressable onPress={() => setHotelForm({ ...hotelForm, is_active: hotelForm.is_active === false })}><Text style={styles.muted}>{hotelForm.is_active !== false ? '✓ Accept bookings' : '○ Unavailable / hidden'}</Text></Pressable>
            <Pressable disabled={saving} style={styles.button} onPress={saveHotel}><Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save Hotel'}</Text></Pressable>
            <Pressable onPress={() => setHotelForm(null)}><Text style={styles.edit}>Cancel</Text></Pressable>
          </View>}

          {section === 'Rooms' && !roomForm && <>
            <Pressable style={styles.button} onPress={() => setRoomForm({ hotel_id: hotels[0]?.id, bed_type: '1 King Bed', max_guests: 2, total_units: 2, size_sqm: 45, price_per_night: 250 })}><Text style={styles.buttonText}>+ Add Suite</Text></Pressable>
            {rooms.map((r) => <Pressable key={r.id} style={styles.row} onPress={() => setRoomForm(r)}>
              <View style={styles.listRow}><Image source={{ uri: r.image_url }} style={styles.thumbnail} />
                <View style={{ flex: 1 }}><Text style={styles.title}>{r.name}</Text>
                  <Text style={styles.muted}>{hotels.find((h) => h.id === r.hotel_id)?.name} · ${r.price_per_night}/night</Text>
                  <Text style={styles.status}>{r.is_active === false || hotels.find((h) => h.id === r.hotel_id)?.is_active === false || (availability[r.id] ?? 0) === 0 ? 'Fully booked / unavailable' : (availability[r.id] ?? 0) + ' units available'}</Text></View>
                <Text style={styles.edit}>Edit</Text></View>
            </Pressable>)}
          </>}

          {section === 'Rooms' && roomForm && <View style={styles.form}>
            <Text style={styles.title}>{roomForm.id ? 'Edit Suite' : 'Add Suite'}</Text>
            <Text style={styles.label}>Hotel</Text><View style={styles.actions}>{hotels.map((h) =>
              <Pressable key={h.id} onPress={() => setRoomForm({ ...roomForm, hotel_id: h.id })} style={[styles.smallButton, roomForm.hotel_id === h.id && styles.selected]}><Text style={styles.smallText}>{h.name}</Text></Pressable>)}</View>
            {field('Suite name', roomForm.name || '', (v) => setRoomForm({ ...roomForm, name: v }))}
            {field('Bed type', roomForm.bed_type || '', (v) => setRoomForm({ ...roomForm, bed_type: v }))}
            <Pressable disabled={uploading} onPress={() => choosePhoto('rooms')} style={styles.smallButton}><Text style={styles.smallText}>{uploading ? 'Uploading photo...' : 'Upload suite photo from gallery'}</Text></Pressable>
            {!!roomForm.image_url && <Image source={{ uri: roomForm.image_url }} style={styles.preview} />}
            {(['price_per_night', 'max_guests', 'size_sqm', 'total_units'] as const).map((key) => field(key.replace(/_/g, ' '), String(roomForm[key] || ''), (v) => setRoomForm({ ...roomForm, [key]: Number(v) }), true))}
            <Pressable onPress={() => setRoomForm({ ...roomForm, is_active: roomForm.is_active === false })}><Text style={styles.muted}>{roomForm.is_active !== false ? '✓ Accept bookings' : '○ Unavailable / hidden'}</Text></Pressable>
            <Pressable disabled={saving} style={styles.button} onPress={saveRoom}><Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save Suite'}</Text></Pressable>
            <Pressable onPress={() => setRoomForm(null)}><Text style={styles.edit}>Cancel</Text></Pressable>
          </View>}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18, borderBottomWidth: 1, borderBottomColor: Colors.border },
  back: { fontSize: 14, color: Colors.accent },
  heading: { fontSize: 20, fontWeight: '700', color: Colors.ink },
  center: { flex: 1, padding: 30, justifyContent: 'center', alignItems: 'center' },
  login: { flex: 1, justifyContent: 'center', padding: 26, gap: 14 },
  error: { fontSize: 12, color: Colors.danger },
  content: { padding: 18, paddingBottom: 48, gap: 12 },
  tabs: { flexDirection: 'row', gap: 5, padding: 4, borderRadius: Radius.md, backgroundColor: Colors.neutralBg },
  tab: { flex: 1, alignItems: 'center', padding: 9, borderRadius: Radius.sm },
  tabActive: { backgroundColor: Colors.card },
  tabText: { fontSize: 10, fontWeight: '600', color: Colors.muted },
  tabTextActive: { color: Colors.ink },
  title: { fontSize: 14, fontWeight: '700', color: Colors.ink, marginBottom: 3 },
  muted: { fontSize: 12, color: Colors.muted, lineHeight: 18 },
  status: { fontSize: 12, fontWeight: '600', color: Colors.accent, marginTop: 6 },
  row: { backgroundColor: Colors.card, borderRadius: Radius.md, padding: 14, borderWidth: 1, borderColor: Colors.border },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumbnail: { width: 48, height: 48, borderRadius: Radius.sm },
  preview: { width: '100%', height: 155, borderRadius: Radius.md },
  edit: { fontSize: 12, fontWeight: '700', color: Colors.accent, paddingVertical: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 7 },
  smallButton: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: Colors.neutralBg },
  selected: { backgroundColor: Colors.accentSoft },
  smallText: { fontSize: 11, fontWeight: '600', color: Colors.ink },
  form: { backgroundColor: Colors.card, padding: 16, borderRadius: Radius.md, gap: 10, borderWidth: 1, borderColor: Colors.border },
  field: { gap: 5 },
  label: { fontSize: 11, fontWeight: '600', color: Colors.muted },
  input: { backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border, padding: 10, borderRadius: Radius.sm, fontSize: 13, color: Colors.ink },
  button: { alignItems: 'center', padding: 12, borderRadius: Radius.md, backgroundColor: Colors.accent },
  scanButton: { alignItems: 'center', padding: 14, borderRadius: Radius.md, backgroundColor: Colors.ink },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
