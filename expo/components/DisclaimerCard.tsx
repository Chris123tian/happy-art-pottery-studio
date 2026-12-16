import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Clock, Flame, PackageCheck, Ban, ShieldCheck, Heart } from 'lucide-react-native';
import { theme } from '@/constants/theme';
import {
  DISCLAIMER_TITLE,
  DISCLAIMER_SECTIONS,
  DISCLAIMER_CLOSING,
  DisclaimerSection,
} from '@/constants/disclaimer';

const ICONS: Record<DisclaimerSection['key'], typeof Clock> = {
  time: Clock,
  firing: Flame,
  collect: PackageCheck,
  refund: Ban,
};

interface Props {
  /** Booking page: single column, tighter spacing. */
  compact?: boolean;
}

export function DisclaimerCard({ compact = false }: Props) {
  const { width } = useWindowDimensions();
  const twoColumns = !compact && width >= 900;

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <ShieldCheck color={theme.colors.white} size={20} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, compact && styles.titleCompact]}>{DISCLAIMER_TITLE}</Text>
          <Text style={styles.subtitle}>Please read before booking your session</Text>
        </View>
      </View>

      <View style={[styles.grid, twoColumns && styles.gridTwo]}>
        {DISCLAIMER_SECTIONS.map((s) => {
          const Icon = ICONS[s.key];
          return (
            <View key={s.key} style={[styles.item, twoColumns && styles.itemTwo]}>
              <View style={styles.itemHead}>
                <View style={styles.itemIcon}>
                  <Icon color={theme.colors.primary} size={18} />
                </View>
                <Text style={styles.itemHeading}>{s.heading}</Text>
              </View>
              <Text style={styles.body}>{s.body}</Text>
              {s.options && (
                <View style={styles.options}>
                  {s.optionsIntro ? <Text style={styles.optionsIntro}>{s.optionsIntro}</Text> : null}
                  {s.options.map((o, i) => (
                    <View key={i} style={styles.optionRow}>
                      <View style={styles.optionNum}>
                        <Text style={styles.optionNumText}>{i + 1}</Text>
                      </View>
                      <Text style={[styles.body, { flex: 1 }]}>{o}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.closing}>
        <Heart color={theme.colors.primary} size={16} fill={theme.colors.primary} />
        <Text style={styles.closingText}>{DISCLAIMER_CLOSING}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: '#F0E4DA',
    ...theme.shadows.sm,
  },
  cardCompact: {
    padding: theme.spacing.md,
    shadowOpacity: 0,
    elevation: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F0E4DA',
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.colors.text,
  },
  titleCompact: {
    fontSize: 18,
  },
  subtitle: {
    fontSize: 13,
    color: theme.colors.textLight,
    marginTop: 2,
  },
  grid: {
    gap: theme.spacing.md,
  },
  gridTwo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  item: {
    backgroundColor: '#FFF8F3',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  itemTwo: {
    width: '48.5%' as any,
    flexGrow: 1,
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  itemIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE7DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemHeading: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    color: theme.colors.textLight,
  },
  options: {
    marginTop: 10,
    gap: 8,
  },
  optionsIntro: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  optionNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  optionNumText: {
    color: theme.colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  closing: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F0E4DA',
  },
  closingText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    fontStyle: 'italic',
    color: theme.colors.text,
  },
});
