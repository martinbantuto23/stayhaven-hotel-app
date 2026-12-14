import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { RoomCard } from '@/components/RoomCard';
import { dateIn, loadRoomAvailability } from '@/lib/availability';
import { Colors, Radius } from '@/constants/theme';
import type { Hotel, Room } from '@/types/database';

export default function HotelDetailScreen() {
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [availableUnits, setAvailableUnits] = useState<Record<string, number> | null>(null);
  const [isFav, setIsFav] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase.from('hotels').select('*').eq('id', id).single(),
      supabase.from('rooms').select('*').eq('hotel_id', id).order('price_per_night'),
      user
        ? supabase.from('favorites').select('id').eq('user_id', user.id).eq('hotel_id', id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]).then(([hotelRes, roomsRes, favRes]) => {
      if (hotelRes.data) setHotel(hotelRes.data as Hotel);
      if (roomsRes.data) setRooms(roomsRes.data as Room[]);
      setIsFav(Boolean(favRes.data));
      setLoading(false);
    });
    loadRoomAvailability(dateIn(4), dateIn(7))
      .then(setAvailableUnits)
      .catch(() => setAvailableUnits(null));
  }, [id, user]);

  const toggleFav = async () => {
    if (!user || !hotel) {
      router.push('/(auth)/login');
      return;
    }
    if (isFav) {
      setIsFav(false);
      await supabase.from('favorites').delete().eq('user_id', user.id).eq('hotel_id', hotel.id);
    } else {
      setIsFav(true);
      await supabase.from('favorites').insert({ user_id: user.id, hotel_id: hotel.id });
    }
  };

  if (loading || !hotel) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  const photos = [hotel.cover_image, ...hotel.gallery.filter((uri) => uri !== hotel.cover_image)];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.galleryWrap}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            setActiveSlide(Math.round(e.nativeEvent.contentOffset.x / width));
          }}
        >
          {photos.map((uri, i) => (
            <Image key={i} source={{ uri }} style={[styles.photo, { width }]} />
          ))}
        </ScrollView>

        <View style={styles.topControls}>
          <Pressable onPress={() => router.back()} style={styles.circleBtn}>
            <Ionicons name="arrow-back" size={20} color={Colors.ink} />
          </Pressable>
          <Pressable onPress={toggleFav} style={styles.circleBtn}>
            <Ionicons
              name={isFav ? 'heart' : 'heart-outline'}
              size={20}
              color={isFav ? '#DC2626' : Colors.ink}
            />
          </Pressable>
        </View>

        <View style={styles.dots}>
          {photos.map((_, i) => (
            <View key={i} style={[styles.dot, i === activeSlide && styles.dotActive]} />
          ))}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.metaTop}>
          <Text style={styles.category}>{hotel.category}</Text>
          <View style={styles.rating}>
            <Ionicons name="star" size={14} color={Colors.gold} />
            <Text style={styles.ratingText}>
              {Number(hotel.rating).toFixed(2)} ({hotel.review_count})
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{hotel.name}</Text>
        <Text style={styles.address}>{hotel.address}</Text>

        <View style={styles.hoursRow}>
          <View style={styles.hourCard}>
            <Text style={styles.hourLabel}>CHECK-IN</Text>
            <Text style={styles.hourVal}>From {hotel.check_in_time}</Text>
          </View>
          <View style={styles.hourCard}>
            <Text style={styles.hourLabel}>CHECK-OUT</Text>
            <Text style={styles.hourVal}>Until {hotel.check_out_time}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>About this property</Text>
        <Text style={styles.description}>{hotel.description}</Text>

        <Text style={styles.sectionTitle}>Amenities</Text>
        <View style={styles.amenities}>
          {hotel.amenities.map((a) => (
            <View key={a} style={styles.amenityChip}>
              <Ionicons name="checkmark-circle-outline" size={14} color={Colors.accent} />
              <Text style={styles.amenityText}>{a}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Suites for {dateIn(4)} to {dateIn(7)}</Text>
        {rooms.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            availableUnits={hotel.is_active === false || room.is_active === false ? 0 : availableUnits?.[room.id]}
            onSelect={() => router.push(`/booking/${room.id}`)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bg },
  galleryWrap: { position: 'relative', height: 290 },
  photo: { height: 290 },
  topControls: {
    position: 'absolute',
    top: 48,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    position: 'absolute',
    bottom: 14,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { width: 18, backgroundColor: '#FFFFFF' },
  body: { padding: 18 },
  metaTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  category: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: Colors.accent,
  },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  title: { fontSize: 26, fontWeight: '700', color: Colors.ink, marginTop: 4 },
  address: { fontSize: 13, color: Colors.muted, marginTop: 3 },
  hoursRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  hourCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  hourLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: Colors.subtle },
  hourVal: { fontSize: 14, fontWeight: '700', color: Colors.ink, marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.ink, marginTop: 22, marginBottom: 10 },
  description: { fontSize: 14, lineHeight: 22, color: '#44403C' },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  amenityText: { fontSize: 12, color: Colors.ink, fontWeight: '500' },
});
