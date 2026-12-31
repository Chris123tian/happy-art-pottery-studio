import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Save, Plus, Trash2, Ban } from 'lucide-react-native';
import { AdminHeader } from '@/components/AdminHeader';
import { theme } from '@/constants/theme';
import { dataService } from '@/services/dataService';
import { useData } from '@/contexts/DataContext';
import { ClosedDay } from '@/types';
import { formatClosedDate } from '@/services/closedDays';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function AdminClosedDays() {
  const queryClient = useQueryClient();
  const { settings } = useData();
  const [days, setDays] = useState<ClosedDay[]>([]);
  const [newDate, setNewDate] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings?.closedDays) {
      setDays([...settings.closedDays].sort((a, b) => String(a.dateISO).localeCompare(String(b.dateISO))));
    }
  }, [settings?.closedDays]);

  const notify = (msg: string) => {
    if (Platform.OS === 'web') alert(msg);
    else Alert.alert('Happy Art Admin', msg);
  };

  const saveMutation = useMutation({
    mutationFn: async (data: ClosedDay[]) => {
      if (!settings) throw new Error('Settings not loaded yet');
      return await dataService.updateSettings({ ...settings, closedDays: data });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
      notify('Closed days saved successfully!');
    },
    onError: (error) => {
      console.error('[AdminClosedDays] Error saving:', error);
      notify('Failed to save closed days. Please try again.');
    },
  });

  const cleaned = useMemo(() => {
    const seen = new Set<string>();
    return days
      .filter((d) => DATE_RE.test(String(d.dateISO || '')) && !seen.has(d.dateISO) && (seen.add(d.dateISO), true))
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  }, [days]);

  const handleSave = async () => {
    if (!settings) { notify('Settings are still loading. Please try again in a moment.'); return; }
    setSaving(true);
    try { await saveMutation.mutateAsync(cleaned); }
    finally { setSaving(false); }
  };

  const addDay = () => {
    const iso = newDate.trim();
    if (!DATE_RE.test(iso) || isNaN(Date.parse(iso + 'T12:00:00Z'))) {
      notify('Please enter the date as YYYY-MM-DD, for example 2027-01-01.');
      return;
    }
    if (days.some((d) => d.dateISO === iso)) { notify('That day is already in the closed days list.'); return; }
    setDays([...days, { dateISO: iso, message: newMessage.trim() }].sort((a, b) => a.dateISO.localeCompare(b.dateISO)));
    setNewDate('');
    setNewMessage('');
  };

  const removeDay = (iso: string) => setDays(days.filter((d) => d.dateISO !== iso));
  const editMessage = (iso: string, value: string) => setDays(days.map((d) => (d.dateISO === iso ? { ...d, message: value } : d)));

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="admin-closed-days-screen">
      <AdminHeader />
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerIcon}><Ban color={theme.colors.white} size={22} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Closed Days</Text>
            <Text style={styles.subtitle}>Days Happy Art does not work. Customers cannot book or pay the 30% deposit for these days, and your message is shown to them.</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add a closed day</Text>
          <Text style={styles.label}>Date (YYYY-MM-DD) *</Text>
          <TextInput style={styles.input} value={newDate} onChangeText={setNewDate} placeholder="2027-01-01" placeholderTextColor={theme.colors.textLight} autoCapitalize="none" />
          <Text style={styles.label}>Message to customers</Text>
          <TextInput style={[styles.input, styles.multiline]} value={newMessage} onChangeText={setNewMessage} placeholder="Happy Art is closed on this day. Please choose another day." placeholderTextColor={theme.colors.textLight} multiline />
          <TouchableOpacity style={styles.addButton} onPress={addDay} activeOpacity={0.8}>
            <Plus color={theme.colors.white} size={18} />
            <Text style={styles.addButtonText}>Add closed day</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Closed days ({days.length})</Text>
          <Text style={styles.hint}>Edit the message for any day, delete days you are open again, then tap Save changes.</Text>
          {days.length === 0 ? (
            <Text style={styles.empty}>No closed days set. Every day (except Wednesdays and Sundays) is open for booking.</Text>
          ) : days.map((day) => (
            <View key={day.dateISO} style={styles.dayRow}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayDate}>{formatClosedDate(day.dateISO)}</Text>
                <TouchableOpacity onPress={() => removeDay(day.dateISO)} style={styles.deleteButton} activeOpacity={0.7}>
                  <Trash2 color="#B3261E" size={18} />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={day.message || ''}
                onChangeText={(v) => editMessage(day.dateISO, v)}
                placeholder="Message shown to customers for this day..."
                placeholderTextColor={theme.colors.textLight}
                multiline
              />
            </View>
          ))}
        </View>

        <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
          <Save color={theme.colors.white} size={20} />
          <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save changes'}</Text>
        </TouchableOpacity>
        <View style={{ height: theme.spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.white },
  scrollView: { flex: 1 },
  content: { padding: theme.spacing.md },
  header: { flexDirection: 'row', gap: theme.spacing.md, alignItems: 'flex-start', marginBottom: theme.spacing.md },
  headerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#B3261E', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '700' as const, color: theme.colors.secondary },
  subtitle: { fontSize: 14, color: theme.colors.textLight, lineHeight: 20, marginTop: 4 },
  card: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.lg, padding: theme.spacing.md, marginBottom: theme.spacing.md, gap: theme.spacing.sm },
  cardTitle: { fontSize: 18, fontWeight: '700' as const, color: theme.colors.secondary },
  hint: { fontSize: 13, color: theme.colors.textLight, lineHeight: 18 },
  empty: { fontSize: 14, color: theme.colors.textLight, paddingVertical: theme.spacing.sm },
  label: { fontSize: 14, fontWeight: '600' as const, color: theme.colors.text },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.md, padding: theme.spacing.md, fontSize: 16, color: theme.colors.text, backgroundColor: theme.colors.white },
  multiline: { minHeight: 64, textAlignVertical: 'top' as const },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.secondary, borderRadius: theme.borderRadius.md, padding: theme.spacing.md },
  addButtonText: { color: theme.colors.white, fontSize: 16, fontWeight: '700' as const },
  dayRow: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: theme.spacing.sm, gap: theme.spacing.sm },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayDate: { fontSize: 16, fontWeight: '700' as const, color: theme.colors.text },
  deleteButton: { padding: theme.spacing.xs },
  saveButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.md, padding: theme.spacing.md },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: theme.colors.white, fontSize: 16, fontWeight: '700' as const },
});
