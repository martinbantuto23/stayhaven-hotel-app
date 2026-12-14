import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius } from '@/constants/theme';
import type { BookingStatus } from '@/types/database';

const CONFIG: Record<BookingStatus, { label: string; bg: string; color: string }> = {
  pending: { label: 'Pending', bg: '#FEF3C7', color: '#92400E' },
  approved: { label: 'Approved', bg: Colors.successBg, color: Colors.success },
  completed: { label: 'Completed', bg: Colors.neutralBg, color: Colors.muted },
  cancelled: { label: 'Cancelled', bg: Colors.dangerBg, color: Colors.danger },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const cfg = CONFIG[status];
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
