import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { ReservationQR } from '@/components/ReservationQR';
import { makePassPayload } from '@/lib/checkin';
import { Colors, Radius } from '@/constants/theme';
import type { Booking } from '@/types/database';

export default function ReservationPassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !id) { setBooking(null); setLoading(false); return; }
    const { data } = await supabase.from('bookings')
      .select('*, hotels(id, name, city, country, cover_image, check_in_time, check_out_time), rooms(id, name, bed_type)')
      .eq('id', id).eq('user_id', user.id).maybeSingle();
    setBooking(data as Booking | null);
    setLoading(false);
  }, [id, user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={styles.safe}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  My Trips</Text></Pressable>
      {loading ? <ActivityIndicator style={{ marginTop: 90 }} color={Colors.accent} /> : !user || !booking ? (
        <View style={styles.center}><Text style={styles.title}>Pass unavailable</Text><Text style={styles.muted}>Sign in with the account that made this reservation.</Text></View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.brand}>STAYHAVEN · GUEST PASS</Text>
          <Text style={styles.heading}>{booking.hotels?.name || 'Your stay'}</Text>
          <Text style={styles.muted}>{booking.rooms?.name || 'Suite'} · {booking.guests} guests</Text>
          <View style={styles.ticket}>
            <Text style={styles.label}>CONFIRMATION</Text>
            <Text style={styles.code}>{booking.confirmation_code}</Text>
            <View style={styles.divider} />
            <View style={styles.dateRow}>
              <View><Text style={styles.label}>CHECK-IN</Text><Text style={styles.date}>{booking.check_in}</Text></View>
              <View><Text style={styles.label}>CHECK-OUT</Text><Text style={styles.date}>{booking.check_out}</Text></View>
            </View>
            <Text style={[styles.muted, { marginTop: 12 }]}>Guest: {profile?.full_name || user.email}</Text>
          </View>
          {booking.status === 'approved' && new Date().toISOString().slice(0, 10) < booking.check_out && !booking.checked_in_at && booking.check_in_token ? (
            <View style={styles.qrBox}>
              <ReservationQR value={makePassPayload(booking.check_in_token)} size={194} />
              <Text style={styles.qrTitle}>Present at reception</Text>
              <Text style={styles.muted}>Staff will scan this pass on your check-in date. Keep it private; it works once.</Text>
            </View>
          ) : (
            <View style={styles.qrBox}>
              <Text style={styles.qrTitle}>{booking.checked_in_at ? 'Already checked in' : booking.status === 'pending' ? 'Awaiting approval' : booking.status === 'approved' && new Date().toISOString().slice(0, 10) >= booking.check_out ? 'Stay completed' : booking.status === 'approved' ? 'QR setup needed' : 'Pass no longer valid'}</Text>
              <Text style={styles.muted}>{booking.checked_in_at ? 'Checked in at ' + new Date(booking.checked_in_at).toLocaleString() : booking.status === 'approved' ? 'Only active approved stays show a QR pass.' : 'A QR pass appears after staff approves the request.'}</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  back: { padding: 18 }, backText: { fontSize: 14, fontWeight: '700', color: Colors.accent },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  content: { padding: 20, paddingBottom: 48 },
  brand: { color: Colors.accent, fontWeight: '700', fontSize: 11, letterSpacing: 1.5 },
  heading: { fontSize: 25, fontWeight: '700', color: Colors.ink, marginTop: 6, marginBottom: 3 },
  title: { fontSize: 19, fontWeight: '700', color: Colors.ink },
  muted: { fontSize: 13, color: Colors.muted, lineHeight: 20 },
  ticket: { marginTop: 22, padding: 18, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.lg },
  label: { fontSize: 10, color: Colors.subtle, fontWeight: '700', letterSpacing: 1 },
  code: { fontSize: 23, color: Colors.accent, fontWeight: '700', marginTop: 3 },
  divider: { borderBottomWidth: 1, borderColor: Colors.border, marginVertical: 16, borderStyle: 'dashed' },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between' },
  date: { fontSize: 15, color: Colors.ink, fontWeight: '700', marginTop: 4 },
  qrBox: { marginTop: 20, padding: 22, alignItems: 'center', backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.lg, gap: 8 },
  qrTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink },
});
