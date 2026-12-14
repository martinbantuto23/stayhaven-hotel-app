import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '@/constants/theme';
import type { HotelSummary } from '@/types/database';

interface Props {
  hotel: HotelSummary;
  isFavorite: boolean;
  availableUnits?: number;
  onPress: () => void;
  onToggleFavorite: () => void;
}

export function HotelCard({ hotel, isFavorite, availableUnits, onPress, onToggleFavorite }: Props) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }]}>
      <View style={styles.imageWrap}>
        <Image source={{ uri: hotel.cover_image }} style={styles.image} />
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{hotel.category}</Text>
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          hitSlop={10}
          style={styles.heartBtn}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? '#DC2626' : Colors.ink}
          />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.title} numberOfLines={1}>
            {hotel.name}
          </Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color={Colors.gold} />
            <Text style={styles.ratingText}>{Number(hotel.rating).toFixed(2)}</Text>
          </View>
        </View>

        <Text style={styles.location}>
          {hotel.city}, {hotel.country}
        </Text>
        {availableUnits !== undefined && <Text style={{ marginTop: 5, fontSize: 11, fontWeight: '700', color: availableUnits === 0 ? Colors.danger : Colors.success }}>
          {availableUnits === 0 ? 'Fully booked for shown dates' : availableUnits + ' suites available for shown dates'}
        </Text>}

        <View style={styles.footer}>
          <Text style={styles.price}>
            ${Number(hotel.price_per_night).toLocaleString()}
            <Text style={styles.priceUnit}> / night</Text>
          </Text>
          <Text style={styles.reviews}>{hotel.review_count} reviews</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  imageWrap: {
    position: 'relative',
    height: 196,
    backgroundColor: Colors.neutralBg,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  categoryPill: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: 'rgba(28, 25, 23, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  categoryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  heartBtn: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: Colors.ink,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  location: {
    marginTop: 2,
    fontSize: 13,
    color: Colors.muted,
  },
  footer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.neutralBg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  priceUnit: {
    fontSize: 12,
    fontWeight: '400',
    color: Colors.muted,
  },
  reviews: {
    fontSize: 12,
    color: Colors.subtle,
  },
});
