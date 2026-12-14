import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { effectiveBookingStatus } from '@/lib/bookingRules';
import { Colors, Radius } from '@/constants/theme';
import type { Booking, BookingStatus } from '@/types/database';

const TABS: { key: BookingStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'completed', label: 'Archive' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function TripsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<BookingStatus>('pending');

  const loadBookings = useCallback(async () => {
    if (!user) {
      setBookings([]);
      return;
    }
    const { data, error } = await supabase
      .from('bookings')
      .select('*, hotels(id, name, city, country, cover_image, check_in_time, check_out_time), rooms(id, name, bed_type)')
      .eq('user_id', user.id)
      .order('check_in', { ascending: false });

    if (!error && data) {
      const today = new Date().toISOString().slice(0, 10);
      setBookings((data as Booking[]).map((b) => ({ ...b, status: effectiveBookingStatus(b, today) })));
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings])
  );

  const cancelBooking = (booking: Booking) => {
    Alert.alert(
      'Cancel reservation?',
      `Cancel ${booking.confirmation_code} at ${booking.hotels?.name ?? 'this hotel'}?`,
      [
        { text: 'Keep Stay', style: 'cancel' },
        {
          text: 'Cancel Stay',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.rpc('cancel_booking_safe', {
              p_booking_id: booking.id,
            });
            if (error) {
              Alert.alert('Error', error.message);
            } else {
              loadBookings();
            }
          },
        },
      ]
    );
  };

  const visible = useMemo(
    () => bookings.filter((b) => b.status === activeTab),
    [bookings, activeTab]
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.emptyTitle}>View your reservations</Text>
        <Text style={styles.emptySub}>Sign in to access confirmation codes and manage upcoming stays.</Text>
        <Pressable onPress={() => router.push('/(auth)/login')} style={styles.primaryBtn}>
          <Text style={styles.primaryText}>Sign In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.top}>
        <Text style={styles.heading}>My Trips</Text>
        <View style={styles.segment}>
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setActiveTab(t.key)}
                style={[styles.segBtn, active && styles.segActive]}
              >
                <Text style={[styles.segText, active && styles.segTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 18, paddingTop: 6 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            {item.hotels?.cover_image && (
              <Image source={{ uri: item.hotels.cover_image }} style={styles.cover} />
            )}
            <View style={styles.body}>
              <View style={styles.rowBetween}>
                <StatusBadge status={item.status} />
                <Text style={styles.code}>{item.confirmation_code}</Text>
              </View>
              <Text style={styles.hotelName}>{item.hotels?.name}</Text>
              <Text style={styles.roomName}>
                {item.rooms?.name} · {item.guests} {item.guests === 1 ? 'guest' : 'guests'}
              </Text>
              <View style={styles.datesBox}>
                <Text style={styles.dateText}>{item.check_in} → {item.check_out}</Text>
                <Text style={styles.nightsText}>{item.nights} nights</Text>
              </View>
              <View style={styles.footer}>
                <Text style={styles.total}>Total ${Number(item.total_price).toLocaleString()}</Text>
                {(item.status === 'pending' || item.status === 'approved') && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {item.status === 'approved' && <Pressable onPress={() => router.push(`/pass/${item.id}`)} style={styles.passBtn}>
                      <Text style={styles.passText}>View QR Pass</Text>
                    </Pressable>}
                    {!item.checked_in_at && item.check_in > new Date().toISOString().slice(0, 10) && <Pressable onPress={() => cancelBooking(item)} style={styles.cancelBtn}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>}
                  </View>
                )}
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: 48 }}>
            <Text style={styles.emptyTitle}>No {activeTab} stays</Text>
            <Text style={styles.emptySub}>Explore boutique properties to book your next escape.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  top: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 10 },
  heading: { fontSize: 26, fontWeight: '700', color: Colors.ink, marginBottom: 12 },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.neutralBg,
    borderRadius: Radius.md,
    padding: 4,
  },
  segBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  segActive: { backgroundColor: Colors.card },
  segText: { fontSize: 10, fontWeight: '600', color: Colors.muted },
  segTextActive: { color: Colors.ink },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  cover: { width: '100%', height: 124 },
  body: { padding: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: Colors.muted },
  hotelName: { fontSize: 17, fontWeight: '700', color: Colors.ink, marginTop: 8 },
  roomName: { fontSize: 13, color: Colors.muted, marginTop: 2 },
  datesBox: {
    marginTop: 10,
    backgroundColor: Colors.neutralBg,
    padding: 10,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateText: { fontSize: 12, fontWeight: '600', color: Colors.ink },
  nightsText: { fontSize: 12, color: Colors.muted },
  footer: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  total: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  passBtn: { backgroundColor: Colors.ink, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.sm },
  passText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  cancelText: { fontSize: 12, fontWeight: '600', color: Colors.danger },
  center: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.ink },
  emptySub: { fontSize: 13, color: Colors.muted, textAlign: 'center', marginTop: 6 },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: Colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700' },
});
