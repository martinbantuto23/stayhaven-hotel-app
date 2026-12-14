import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { HotelCard } from '@/components/HotelCard';
import { Colors, Radius } from '@/constants/theme';
import type { Hotel } from '@/types/database';

export default function SavedScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [hotels, setHotels] = useState<Hotel[]>([]);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setHotels([]);
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .select('hotel_id, hotels(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const list = (data ?? [])
      .map((row: any) => row.hotels as Hotel | null)
      .filter((h): h is Hotel => Boolean(h));
    setHotels(list);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  const removeFavorite = async (hotelId: string) => {
    if (!user) return;
    setHotels((prev) => prev.filter((h) => h.id !== hotelId));
    await supabase.from('favorites').delete().eq('user_id', user.id).eq('hotel_id', hotelId);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Save your favorite stays</Text>
        <Text style={styles.sub}>Sign in to sync your shortlist across all devices.</Text>
        <Pressable onPress={() => router.push('/(auth)/login')} style={styles.btn}>
          <Text style={styles.btnText}>Sign In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={hotels}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 18 }}
        ListHeaderComponent={<Text style={styles.heading}>Saved Stays</Text>}
        renderItem={({ item }) => (
          <HotelCard
            hotel={item}
            isFavorite
            onPress={() => router.push(`/hotel/${item.id}`)}
            onToggleFavorite={() => removeFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          <View style={{ marginTop: 48, alignItems: 'center' }}>
            <Text style={styles.title}>No saved hotels yet</Text>
            <Text style={styles.sub}>Tap the heart icon on any property to add it here.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  heading: { fontSize: 26, fontWeight: '700', color: Colors.ink, marginBottom: 16 },
  center: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { fontSize: 18, fontWeight: '700', color: Colors.ink },
  sub: { fontSize: 13, color: Colors.muted, textAlign: 'center', marginTop: 6 },
  btn: {
    marginTop: 18,
    backgroundColor: Colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});
