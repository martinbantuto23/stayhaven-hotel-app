import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { BookingDatePicker } from '@/components/BookingDatePicker';
import { loadRoomAvailability } from '@/lib/availability';
import { calculateTotal, nightsBetween } from '@/lib/bookingRules';
import { Colors, Radius } from '@/constants/theme';
import type { Hotel, Room } from '@/types/database';

function addDays(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function BookingScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [checkIn, setCheckIn] = useState(() => addDays(4));
  const [checkOut, setCheckOut] = useState(() => addDays(7));
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!roomId) return;
    supabase
      .from('rooms')
      .select('*, hotels(*)')
      .eq('id', roomId)
      .single()
      .then(({ data }) => {
        if (data) {
          setRoom(data as Room);
          setHotel((data as any).hotels as Hotel);
          setGuests(Math.min(2, data.max_guests));
        }
      });
  }, [roomId]);

  useEffect(() => {
    let active = true;
    setAvailableUnits(null);
    if (!roomId || !checkIn || !checkOut) return;
    loadRoomAvailability(checkIn, checkOut)
      .then((rows) => { if (active) setAvailableUnits(rows[roomId] ?? 0); })
      .catch((error) => { if (active) Alert.alert('Availability unavailable', error.message); });
    return () => { active = false; };
  }, [roomId, checkIn, checkOut]);

  const nights = useMemo(() => {
    return nightsBetween(checkIn, checkOut);
  }, [checkIn, checkOut]);

  const { subtotal, serviceFee, total } = room && nights > 0
    ? calculateTotal(Number(room.price_per_night), nights)
    : { subtotal: 0, serviceFee: 0, total: 0 };

  const confirmBooking = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (!room || nights < 1) {
      Alert.alert('Select dates', 'Please choose both check-in and check-out dates.');
      return;
    }
    if (availableUnits === null || availableUnits < 1 || room.is_active === false || hotel?.is_active === false) {
      Alert.alert('Fully booked', 'This suite is unavailable for the selected dates. Choose other dates.');
      return;
    }

    setSubmitting(true);
    // Uses server-side PostgreSQL RPC to lock row, verify inventory, and calculate total securely
    const { data, error } = await supabase.rpc('create_booking_safe', {
      p_room_id: room.id,
      p_check_in: checkIn,
      p_check_out: checkOut,
      p_guests: guests,
      p_special_requests: notes.trim(),
    });
    setSubmitting(false);

    if (error) {
      Alert.alert('Booking unavailable', error.message);
      return;
    }

    Alert.alert(
      'Request Pending Approval',
      `Confirmation code: ${data.confirmation_code}\n${checkIn} → ${checkOut} (${nights} nights). Your QR pass appears after admin approval.`,
      [{ text: 'View My Trips', onPress: () => router.replace('/(tabs)/trips') }]
    );
  };

  if (!room || !hotel) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.navBar}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.ink} />
        </Pressable>
        <Text style={styles.navTitle}>Confirm Reservation</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }}>
        <View style={styles.summaryCard}>
          <Text style={styles.hotelLabel}>{hotel.city}, {hotel.country}</Text>
          <Text style={styles.hotelName}>{hotel.name}</Text>
          <Text style={styles.roomName}>{room.name} · {room.bed_type}</Text>
        </View>

        <Text style={styles.sectionTitle}>Select dates</Text>
        <BookingDatePicker
          checkIn={checkIn}
          checkOut={checkOut}
          onChange={(ci, co) => {
            setCheckIn(ci);
            setCheckOut(co);
          }}
        />
        <Text style={{ marginTop: 8, fontSize: 13, fontWeight: '700', color: availableUnits === 0 ? Colors.danger : Colors.success }}>
          {availableUnits === null ? 'Checking live inventory...' : availableUnits === 0 ? 'Fully booked for these dates' : availableUnits + ' units available for these dates'}
        </Text>

        <Text style={styles.sectionTitle}>Guests</Text>
        <View style={styles.stepperCard}>
          <View>
            <Text style={styles.stepperTitle}>Total Guests</Text>
            <Text style={styles.stepperSub}>Max {room.max_guests} guests for this suite</Text>
          </View>
          <View style={styles.stepperBtns}>
            <Pressable
              onPress={() => setGuests((g) => Math.max(1, g - 1))}
              style={styles.stepCircle}
            >
              <Ionicons name="remove" size={16} color={Colors.ink} />
            </Pressable>
            <Text style={styles.guestCount}>{guests}</Text>
            <Pressable
              onPress={() => setGuests((g) => Math.min(room.max_guests, g + 1))}
              style={styles.stepCircle}
            >
              <Ionicons name="add" size={16} color={Colors.ink} />
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Special requests (optional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Airport pickup time, pillow preference, celebration..."
          style={styles.notesInput}
        />

        <View style={styles.priceBox}>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>
              ${Number(room.price_per_night).toLocaleString()} × {nights} {nights === 1 ? 'night' : 'nights'}
            </Text>
            <Text style={styles.priceVal}>${subtotal.toLocaleString()}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Taxes & hospitality fee (12%)</Text>
            <Text style={styles.priceVal}>${serviceFee.toLocaleString()}</Text>
          </View>
          <View style={[styles.priceRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total (USD)</Text>
            <Text style={styles.totalVal}>${total.toLocaleString()}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.bottomTotal}>${total.toLocaleString()}</Text>
          <Text style={styles.bottomSub}>{nights} {nights === 1 ? 'night' : 'nights'} · {guests} guests</Text>
        </View>
        <Pressable
          onPress={confirmBooking}
          disabled={submitting || nights < 1 || availableUnits === null || availableUnits < 1 || room.is_active === false || hotel.is_active === false}
          style={[styles.confirmBtn, (submitting || nights < 1 || availableUnits === null || availableUnits < 1 || room.is_active === false || hotel.is_active === false) && { opacity: 0.5 }]}
        >
          <Text style={styles.confirmText}>
            {submitting ? 'Requesting...' : user ? 'Request Booking' : 'Sign In & Request'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.neutralBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  summaryCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 14,
  },
  hotelLabel: { fontSize: 11, fontWeight: '700', color: Colors.accent, textTransform: 'uppercase' },
  hotelName: { fontSize: 18, fontWeight: '700', color: Colors.ink, marginTop: 2 },
  roomName: { fontSize: 13, color: Colors.muted, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 18, marginBottom: 8 },
  stepperCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperTitle: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  stepperSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  stepperBtns: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCount: { fontSize: 15, fontWeight: '700', color: Colors.ink, minWidth: 18, textAlign: 'center' },
  notesInput: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
    minHeight: 76,
    textAlignVertical: 'top',
    fontSize: 14,
    color: Colors.ink,
  },
  priceBox: {
    marginTop: 18,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 14,
    gap: 8,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  priceLabel: { fontSize: 13, color: Colors.muted },
  priceVal: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  totalRow: { borderTopWidth: 1, borderTopColor: Colors.neutralBg, paddingTop: 10, marginTop: 4 },
  totalLabel: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  totalVal: { fontSize: 16, fontWeight: '700', color: Colors.accent },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bottomTotal: { fontSize: 18, fontWeight: '700', color: Colors.ink },
  bottomSub: { fontSize: 12, color: Colors.muted },
  confirmBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: Radius.md,
  },
  confirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
