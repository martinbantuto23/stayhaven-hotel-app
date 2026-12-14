import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '@/constants/theme';

interface Props {
  checkIn: string;
  checkOut: string;
  onChange: (checkIn: string, checkOut: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function BookingDatePicker({ checkIn, checkOut, onChange }: Props) {
  const todayIso = useMemo(() => toIso(new Date()), []);
  const [cursor, setCursor] = useState(() => {
    const base = checkIn ? new Date(checkIn + 'T00:00:00') : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr: (string | null)[] = Array(firstDow).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push(toIso(new Date(year, month, d)));
    }
    return arr;
  }, [cursor]);

  const monthTitle = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const handleSelect = (iso: string) => {
    if (iso < todayIso) return;
    if (!checkIn || (checkIn && checkOut) || iso <= checkIn) {
      onChange(iso, '');
    } else {
      onChange(checkIn, iso);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable
          onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          style={styles.navBtn}
        >
          <Ionicons name="chevron-back" size={18} color={Colors.ink} />
        </Pressable>
        <Text style={styles.month}>{monthTitle}</Text>
        <Pressable
          onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          style={styles.navBtn}
        >
          <Ionicons name="chevron-forward" size={18} color={Colors.ink} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={styles.weekText}>{w}</Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((iso, idx) => {
          if (!iso) return <View key={`empty-${idx}`} style={styles.cell} />;
          const isPast = iso < todayIso;
          const isEdge = iso === checkIn || iso === checkOut;
          const inRange = Boolean(checkIn && checkOut && iso > checkIn && iso < checkOut);
          return (
            <Pressable
              key={iso}
              disabled={isPast}
              onPress={() => handleSelect(iso)}
              style={[
                styles.cell,
                inRange && styles.inRangeCell,
                isEdge && styles.edgeCell,
              ]}
            >
              <Text
                style={[
                  styles.dayText,
                  isPast && styles.pastText,
                  inRange && styles.inRangeText,
                  isEdge && styles.edgeText,
                ]}
              >
                {Number(iso.slice(-2))}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navBtn: {
    padding: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.neutralBg,
  },
  month: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  inRangeCell: {
    backgroundColor: Colors.accentSoft,
    borderRadius: 0,
  },
  edgeCell: {
    backgroundColor: Colors.accent,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  pastText: {
    color: '#D6D3D1',
  },
  inRangeText: {
    color: Colors.accentDark,
  },
  edgeText: {
    color: '#FFFFFF',
  },
});
