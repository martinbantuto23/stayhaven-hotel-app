import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Colors, Radius } from '@/constants/theme';
import type { GuestNotification } from '@/types/database';

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<GuestNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setItems([]); setLoading(false); return; }
    const { data, error } = await supabase.from('notifications').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
    if (!error) setItems((data || []) as GuestNotification[]);
    setLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => {
    load();
    if (!user) return;
    const channel = supabase.channel('guest-notifications-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, () => { load(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, load]));

  const open = async (item: GuestNotification) => {
    if (!item.is_read) {
      const { error } = await supabase.from('notifications').update({ is_read: true })
        .eq('id', item.id).eq('user_id', user?.id);
      if (!error) setItems((current) => current.map((n) => n.id === item.id ? { ...n, is_read: true } : n));
    }
    router.push('/(tabs)/trips');
  };

  return <SafeAreaView style={styles.safe}>
    <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Explore</Text></Pressable>
    <Text style={styles.heading}>Notifications</Text>
    <Text style={styles.sub}>Booking decisions from StayHaven staff appear here.</Text>
    {!user ? <View style={styles.empty}><Text>Sign in to see your booking updates.</Text></View> : loading ?
      <ActivityIndicator style={{ marginTop: 60 }} color={Colors.accent} /> :
      <FlatList data={items} keyExtractor={(item) => item.id} contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No updates yet. Check back after staff review your booking.</Text>}
        renderItem={({ item }) => <Pressable onPress={() => open(item)} style={[styles.item, !item.is_read && styles.unread]}>
          <View style={styles.row}><Text style={styles.title}>{item.title}</Text>{!item.is_read && <View style={styles.dot} />}</View>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.time}>{new Date(item.created_at).toLocaleString()}</Text>
        </Pressable>} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  back: { paddingHorizontal: 18, paddingTop: 14 }, backText: { color: Colors.accent, fontWeight: '700' },
  heading: { fontSize: 26, fontWeight: '700', color: Colors.ink, paddingHorizontal: 18, paddingTop: 16 },
  sub: { fontSize: 12, color: Colors.muted, paddingHorizontal: 18, marginTop: 4 },
  list: { padding: 18, gap: 10 }, empty: { textAlign: 'center', padding: 25, color: Colors.muted, fontSize: 13 },
  item: { backgroundColor: Colors.card, borderRadius: Radius.md, padding: 15, borderWidth: 1, borderColor: Colors.border },
  unread: { borderColor: Colors.accent, backgroundColor: Colors.accentSoft },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.accent },
  body: { fontSize: 12, lineHeight: 18, color: Colors.muted, marginTop: 5 },
  time: { fontSize: 10, color: Colors.subtle, marginTop: 8 },
});
