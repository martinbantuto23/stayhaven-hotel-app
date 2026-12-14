import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '@/constants/theme';
import type { Room } from '@/types/database';

interface Props {
  room: Room;
  availableUnits?: number;
  onSelect: () => void;
}

export function RoomCard({ room, availableUnits, onSelect }: Props) {
  return (
    <View style={styles.card}>
      <Image source={{ uri: room.image_url }} style={styles.image} />
      <View style={styles.body}>
        <Text style={styles.name}>{room.name}</Text>
        <Text style={{ fontSize: 11, fontWeight: '700', color: availableUnits === 0 ? Colors.danger : Colors.success, marginTop: 3 }}>
          {room.is_active === false ? 'Unavailable' : availableUnits === undefined ? 'Checking availability...' : availableUnits === 0 ? 'Fully booked for shown dates' : availableUnits + ' units left for shown dates'}
        </Text>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="bed-outline" size={14} color={Colors.muted} />
            <Text style={styles.metaText}>{room.bed_type}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={14} color={Colors.muted} />
            <Text style={styles.metaText}>Up to {room.max_guests}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="expand-outline" size={14} color={Colors.muted} />
            <Text style={styles.metaText}>{room.size_sqm} m²</Text>
          </View>
        </View>

        <View style={styles.tags}>
          {room.features.map((feat) => (
            <View key={feat} style={styles.tag}>
              <Text style={styles.tagText}>{feat}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <View>
            <Text style={styles.price}>${Number(room.price_per_night).toLocaleString()}</Text>
            <Text style={styles.perNight}>per night · excl. tax</Text>
          </View>
          <Pressable
            onPress={onSelect}
            disabled={availableUnits === undefined || availableUnits === 0 || room.is_active === false}
            style={({ pressed }) => [styles.cta, (availableUnits === undefined || availableUnits === 0 || room.is_active === false) && { opacity: 0.45 }, pressed && { backgroundColor: Colors.accentDark }]}
          >
            <Text style={styles.ctaText}>{availableUnits === 0 || room.is_active === false ? 'Fully Booked' : 'Reserve'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 14,
  },
  image: {
    width: '100%',
    height: 140,
    backgroundColor: Colors.neutralBg,
  },
  body: {
    padding: 14,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: Colors.muted,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  tag: {
    backgroundColor: Colors.neutralBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  tagText: {
    fontSize: 11,
    color: Colors.ink,
    fontWeight: '500',
  },
  footer: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.neutralBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.ink,
  },
  perNight: {
    fontSize: 11,
    color: Colors.muted,
  },
  cta: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
