import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ban } from 'lucide-react-native';
import { theme } from '@/constants/theme';
import { SiteSettings } from '@/types';
import { getUpcomingClosedDays, formatClosedDate, closedDayMessage } from '@/services/closedDays';

/** Shows upcoming days Happy Art is closed (managed by the admin) so customers do not book or pay for them. */
export function ClosedDaysNotice({ settings, limit = 3 }: { settings?: SiteSettings | null; limit?: number }) {
  const days = useMemo(() => getUpcomingClosedDays(settings, limit), [settings, limit]);
  if (days.length === 0) return null;
  return (
    <View style={styles.box} testID="closed-days-notice">
      <View style={styles.headerRow}>
        <Ban color="#B3261E" size={18} />
        <Text style={styles.title}>Days We Are Closed</Text>
      </View>
      {days.map((day) => (
        <Text key={day.dateISO} style={styles.text}>
          <Text style={styles.date}>{formatClosedDate(day.dateISO)}: </Text>
          {closedDayMessage(day)}
        </Text>
      ))}
      <Text style={styles.text}>Please do not book or pay the 30% deposit for these days — choose another day instead.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#FDECEA',
    borderWidth: 1,
    borderColor: '#F3B8B2',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    margin: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  title: { fontSize: 16, fontWeight: '700' as const, color: '#B3261E' },
  text: { fontSize: 14, color: theme.colors.text, lineHeight: 20 },
  date: { fontWeight: '700' as const },
});
