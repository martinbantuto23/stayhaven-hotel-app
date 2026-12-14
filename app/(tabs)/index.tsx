import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { HotelCard } from '@/components/HotelCard';
import { dateIn, loadRoomAvailability } from '@/lib/availability';
import { Colors, Radius } from '@/constants/theme';
import type { HotelSummary, HotelCategory } from '@/types/database';

const CATEGORIES: HotelCategory[] = ['All', 'Coastal', 'Courtyard', 'Alpine', 'Tropical', 'Wellness'];

export default function ExploreScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [hotels, setHotels] = useState<HotelSummary[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [availableByHotel, setAvailableByHotel] = useState<Record<string, number>>({});
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState<HotelCategory>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setAvailabilityReady(false);
    const { data, error } = await supabase
      .from('hotels')
      .select('id,name,city,country,category,cover_image,rating,review_count,price_per_night,featured,is_active')
      .eq('is_active', true)
      .order('featured', { ascending: false })
      .order('rating', { ascending: false });

    if (error) {
      Alert.alert('Could not load hotels', error.message);
    } else {
      setHotels((data ?? []) as HotelSummary[]);
    }

    const [roomRows, availabilityResult] = await Promise.all([
      supabase.from('rooms').select('id,hotel_id,is_active'),
      loadRoomAvailability(dateIn(4), dateIn(7)).catch(() => null),
    ]);
    if (!roomRows.error && availabilityResult) {
      const byHotel: Record<string, number> = {};
      for (const room of roomRows.data || []) {
        if (room.is_active !== false) byHotel[room.hotel_id] = (byHotel[room.hotel_id] || 0) + (availabilityResult[room.id] || 0);
      }
      setAvailableByHotel(byHotel);
      setAvailabilityReady(true);
    }

    if (user) {
      const { data: favs } = await supabase
        .from('favorites')
        .select('hotel_id')
        .eq('user_id', user.id);
      setFavoriteIds(new Set((favs ?? []).map((f) => f.hotel_id)));
    } else {
      setFavoriteIds(new Set());
    }
  }, [user]);

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, [loadData]);

  useFocusEffect(useCallback(() => {
    if (!user) { setUnreadCount(0); return; }
    const refreshCount = () => {
      supabase.from('notifications').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('is_read', false)
        .then(({ count }) => setUnreadCount(count || 0));
    };
    refreshCount();
    const channel = supabase.channel('explore-inbox-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, refreshCount)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const toggleFavorite = async (hotelId: string) => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    const isFav = favoriteIds.has(hotelId);
    const next = new Set(favoriteIds);
    if (isFav) {
      next.delete(hotelId);
      setFavoriteIds(next);
      await supabase.from('favorites').delete().eq('user_id', user.id).eq('hotel_id', hotelId);
    } else {
      next.add(hotelId);
      setFavoriteIds(next);
      await supabase.from('favorites').insert({ user_id: user.id, hotel_id: hotelId });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hotels.filter((h) => {
      const matchCat = category === 'All' || h.category === category;
      const matchSearch =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.country.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [hotels, category, search]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.greeting}>
              {profile?.full_name ? `Welcome back, ${profile.full_name.split(' ')[0]}` : 'STAYHAVEN'}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.headline}>Where to next?</Text>
              <Pressable onPress={() => user ? router.push('/notifications') : router.push('/(auth)/login')}
                style={{ padding: 8 }} accessibilityLabel="Booking notifications">
                <Ionicons name={unreadCount ? 'notifications' : 'notifications-outline'} size={23} color={Colors.accent} />
                {unreadCount > 0 && <View style={{ position: 'absolute', right: 3, top: 3, width: 9, height: 9, borderRadius: 5, backgroundColor: '#DC2626' }} />}
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color={Colors.muted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search city, country, or hotel..."
                placeholderTextColor={Colors.subtle}
                style={styles.searchInput}
              />
              {search.length > 0 && (
                <Pressable onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={Colors.subtle} />
                </Pressable>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
              {CATEGORIES.map((cat) => {
                const active = cat === category;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.catPill, active && styles.catPillActive]}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>{cat}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionLabel}>
              {filtered.length} curated {filtered.length === 1 ? 'stay' : 'stays'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <HotelCard
            hotel={item}
            availableUnits={availabilityReady ? (availableByHotel[item.id] ?? 0) : undefined}
            isFavorite={favoriteIds.has(item.id)}
            onPress={() => router.push(`/hotel/${item.id}`)}
            onToggleFavorite={() => toggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 48 }} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No stays match your search</Text>
              <Text style={styles.emptySub}>Try clearing filters or searching another city.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  listContent: { padding: 18, paddingBottom: 32 },
  header: { marginBottom: 14 },
  greeting: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: Colors.accent,
  },
  headline: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.ink,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 46,
    marginTop: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
  },
  catScroll: {
    marginTop: 14,
    marginHorizontal: -18,
    paddingHorizontal: 18,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  catPillActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  catText: { fontSize: 12, fontWeight: '600', color: Colors.muted },
  catTextActive: { color: '#FFFFFF' },
  sectionLabel: {
    marginTop: 16,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.muted,
  },
  empty: { alignItems: 'center', marginTop: 48 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.ink },
  emptySub: { fontSize: 13, color: Colors.muted, marginTop: 4 },
});
