import React, { useMemo, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  TextInput,
  TouchableOpacity,
  Modal,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { OptimizedImage } from '@/components/OptimizedImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Clock, Users, MapPin, X, CreditCard } from 'lucide-react-native';
import { Header } from '@/components/Header';
import { Button } from '@/components/Button';
import { FloatingWhatsApp } from '@/components/FloatingWhatsApp';
import { theme } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';
import { Event } from '@/types';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BACKEND_URL, apiFetch } from '@/services/api';
import { DisclaimerCard } from '@/components/DisclaimerCard';

export default function Events() {
  console.log('[Events] Screen rendered');
  const { events: rawEvents } = useData();
  const { width: screenWidth } = useWindowDimensions();
  const isLargeScreen = screenWidth > 768;
  const isMediumScreen = screenWidth > 480;
  const isSmallScreen = screenWidth <= 380;
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [bookingForm, setBookingForm] = useState({
    name: '',
    phone: '',
    email: '',
    numberOfPersons: '1',
  });
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const params = useLocalSearchParams<{ reference?: string; trxref?: string }>();

  const events = useMemo(
    () => [...rawEvents].sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    ),
    [rawEvents]
  );

  const formatDate = useCallback((dateString: string | any) => {
    try {
      if (!dateString) return 'Date TBD';
      if (typeof dateString === 'object' && dateString.seconds) {
        const d = new Date(dateString.seconds * 1000);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
      }
      if (typeof dateString === 'object' && dateString.toDate) {
        const d = dateString.toDate();
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
      }
      const str = String(dateString);
      const parts = str.split('-');
      if (parts.length === 3) {
        const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
      }
      const date = new Date(str);
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      }
      return str;
    } catch {
      return String(dateString) || 'Date TBD';
    }
  }, []);

  const openBookingModal = useCallback((event: Event) => {
    setSelectedEvent(event);
    setBookingForm({ name: '', phone: '', email: '', numberOfPersons: '1' });
    setAgreed(false);
    setBookingModalVisible(true);
  }, []);

  const notify = useCallback((msg: string) => {
    if (Platform.OS === 'web') alert(msg);
    else Alert.alert('Happy Art', msg);
  }, []);

  const toISODate = useCallback((dateString: string) => {
    const clean = String(dateString || '').replace(/(\d+)(st|nd|rd|th)\b/gi, '$1').trim();
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(clean);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const d = new Date(clean);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);

  const sendReceiptToWhatsApp = useCallback(async (b: any) => {
    const text = `BOOKING CONFIRMATION RECEIPT\nHappy Art\n\nReceipt No: ${b.receiptNumber}\nName: ${b.name}\nPhone: ${b.phone}\nEmail: ${b.email || ''}\nClass: ${b.classType}\nPersons: ${b.numberOfPersons}\nDate: ${b.date} (${b.day})\nTime: ${b.time || ''}\n\nEstimated total: GHS ${b.totalEstimate}\nDeposit (30%): GHS ${b.depositAmount}\nService charge (Paystack fee): GHS ${b.serviceCharge ?? 0}\nTotal paid: GHS ${b.chargeAmount ?? b.depositAmount}\nPayment ref: ${b.paymentReference}\nPaid: ${b.paidAt ? new Date(b.paidAt).toLocaleString() : ''}`;
    try {
      await Linking.openURL(`https://wa.me/233244311110?text=${encodeURIComponent(text)}`);
    } catch (e) {
      console.warn('[Events] WhatsApp open failed', e);
    }
  }, []);

  const verifyPayment = useCallback(async (reference: string) => {
    setVerifying(true);
    try {
      const out = await apiFetch<any>(`/api/paystack/verify/${encodeURIComponent(reference)}`);
      if (out.paid && out.booking) {
        setReceipt(out.booking);
        setBookingModalVisible(false);
        await sendReceiptToWhatsApp(out.booking);
      } else {
        notify('We could not confirm your payment yet. If you were charged, please contact us on WhatsApp with your reference: ' + reference);
      }
    } catch (e: any) {
      notify(e?.message || 'Could not verify payment.');
    } finally {
      setVerifying(false);
    }
  }, [notify, sendReceiptToWhatsApp]);

  const handledRef = useRef<string | null>(null);
  React.useEffect(() => {
    const ref = (params.reference || params.trxref) as string | undefined;
    if (ref && handledRef.current !== ref) {
      handledRef.current = ref;
      verifyPayment(ref);
    }
  }, [params.reference, params.trxref, verifyPayment]);

  const closeBookingModal = useCallback(() => {
    setBookingModalVisible(false);
    setSelectedEvent(null);
  }, []);

  const handleBookEvent = async () => {
    if (!selectedEvent) return;
    if (!bookingForm.name || !bookingForm.phone || !bookingForm.numberOfPersons) {
      notify('Please fill in all fields');
      return;
    }
    const persons = parseInt(bookingForm.numberOfPersons, 10) || 0;
    const remaining = (selectedEvent.maxParticipants || 0) - (selectedEvent.currentParticipants || 0);
    if (!(persons >= 1) || (selectedEvent.maxParticipants > 0 && persons > remaining)) {
      notify(`Please enter 1 to ${Math.max(remaining, 0)} person(s) for this event.`);
      return;
    }

    const price = Number(selectedEvent.price) || 0;
    if (!(price > 0)) {
      // No price set by the admin yet, so there is no amount to take a deposit on.
      // Fall back to the WhatsApp booking message until a price is set.
      const message = `Hello! I would like to book for the event at Happy Art.

Event: ${selectedEvent.title}
Date: ${formatDate(selectedEvent.date)}
Time: ${selectedEvent.time}

Name: ${bookingForm.name}
Phone: ${bookingForm.phone}
Number of Persons: ${bookingForm.numberOfPersons}

Please confirm my booking. Thank you!`;
      Linking.openURL(`https://wa.me/233244311110?text=${encodeURIComponent(message)}`).catch(() => notify('Could not open WhatsApp'));
      closeBookingModal();
      return;
    }

    if (!bookingForm.email || !/^\S+@\S+\.\S+$/.test(bookingForm.email.trim())) {
      notify('Please enter a valid email address.');
      return;
    }
    if (!agreed) {
      notify('Please accept the Happy Art disclaimer to continue.');
      return;
    }
    const dateISO = toISODate(selectedEvent.date);
    if (!dateISO) {
      notify('This event date is not set correctly yet. Please book via WhatsApp below.');
      return;
    }

    setIsSubmitting(true);
    try {
      const [y, mo, da] = dateISO.split('-').map(Number);
      const eventDate = new Date(y, mo - 1, da);
      const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const booking = await apiFetch<any>('/api/c/bookings', {
        method: 'POST',
        body: JSON.stringify({
          id: Date.now().toString(),
          name: bookingForm.name.trim(),
          phone: bookingForm.phone.trim(),
          email: bookingForm.email.trim(),
          numberOfPersons: persons,
          date: formatDate(selectedEvent.date),
          dateISO,
          day: FULL_DAYS[eventDate.getDay()],
          time: selectedEvent.time,
          classType: `Event: ${selectedEvent.title}`,
          bookingType: 'event',
          eventId: selectedEvent.id,
          eventTitle: selectedEvent.title,
          bookingMethod: 'paystack',
          status: 'pending',
          createdAt: new Date().toISOString(),
        }),
      });
      const callbackUrl = Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/events`
        : `${BACKEND_URL}/paystack/done`;
      const init = await apiFetch<any>('/api/paystack/initialize', {
        method: 'POST',
        body: JSON.stringify({ bookingId: booking.id, email: bookingForm.email.trim(), callbackUrl }),
      });
      if (Platform.OS === 'web') {
        window.location.href = init.authorizationUrl;
        return;
      }
      await WebBrowser.openBrowserAsync(init.authorizationUrl);
      await verifyPayment(init.reference);
    } catch (error: any) {
      console.error('[Events] Error booking event:', error);
      notify(error?.message === 'event_price_not_set'
        ? 'This event has no ticket price set yet. Please book via WhatsApp.'
        : error?.message || 'Failed to submit booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalPersons = parseInt(bookingForm.numberOfPersons, 10) || 0;
  const modalPrice = Number(selectedEvent?.price) || 0;
  const modalTotal = Math.round(modalPrice * modalPersons * 100) / 100;
  const modalDeposit = Math.round(modalTotal * 0.3 * 100) / 100;
  const modalCharge = modalDeposit > 0 ? Math.ceil((modalDeposit / (1 - 0.0195)) * 100) / 100 : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="events-screen">
      <Header />
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Upcoming Events</Text>
          <Text style={styles.heroSubtitle}>
            Join us for special workshops, classes, and pottery experiences
          </Text>
        </View>

        {receipt && (
          <View style={{ padding: theme.spacing.md }}>
            <View style={styles.receiptCard}>
              <Text style={styles.receiptTitle}>Booking Confirmed</Text>
              <Text style={styles.receiptText}>Receipt {receipt.receiptNumber}</Text>
              <Text style={styles.receiptText}>Name: {receipt.name}</Text>
              <Text style={styles.receiptText}>Event: {receipt.eventTitle || receipt.classType} ({receipt.numberOfPersons} person(s))</Text>
              <Text style={styles.receiptText}>Date: {receipt.date} ({receipt.day}), {receipt.time}</Text>
              <Text style={styles.receiptText}>Estimated total: GHS {receipt.totalEstimate}</Text>
              <Text style={styles.receiptText}>Deposit (30%): GHS {receipt.depositAmount}</Text>
              <Text style={styles.receiptText}>Service charge: GHS {receipt.serviceCharge ?? 0}</Text>
              <Text style={styles.receiptText}>Total paid: GHS {receipt.chargeAmount ?? receipt.depositAmount}</Text>
              <Text style={styles.receiptText}>Reference: {receipt.paymentReference}</Text>
            </View>
            <View style={{ height: theme.spacing.sm }} />
            <Button title="Send receipt to Happy Art on WhatsApp" onPress={() => sendReceiptToWhatsApp(receipt)} />
            <View style={{ height: theme.spacing.sm }} />
            <Button title="Done" variant="outline" onPress={() => setReceipt(null)} />
          </View>
        )}
        {verifying && (
          <Text style={{ textAlign: 'center', padding: theme.spacing.md, color: theme.colors.textLight }}>
            Confirming your payment...
          </Text>
        )}

        <View style={[styles.content, isLargeScreen && styles.contentLarge]}>
          {events.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No Events Yet</Text>
              <Text style={styles.emptyText}>
                Check back soon for upcoming pottery workshops and events!
              </Text>
            </View>
          ) : (
            events.map((event) => (
              <View key={event.id} style={[styles.eventCard, isMediumScreen && styles.eventCardMedium, isLargeScreen && styles.eventCardLarge]}>
                <OptimizedImage
                  uri={event.image}
                  style={styles.eventImage}
                  fitToImage
                  aspectRatio={1.5}
                  priority="normal"
                  targetWidth={isLargeScreen ? 600 : 480}
                  recyclingKey={`event-${event.id}`}
                />
                <View style={styles.eventContent}>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryText}>{event.category}</Text>
                  </View>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  <Text style={styles.eventDescription}>{event.description}</Text>

                  <View style={styles.eventDetails}>
                    <View style={styles.detailRow}>
                      <Calendar color={theme.colors.primary} size={20} />
                      <Text style={styles.detailText}>{formatDate(event.date)}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Clock color={theme.colors.primary} size={20} />
                      <Text style={styles.detailText}>
                        {event.time} ({event.duration})
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Users color={theme.colors.primary} size={20} />
                      <Text style={styles.detailText}>
                        {event.currentParticipants}/{event.maxParticipants} enrolled
                      </Text>
                    </View>
                    {event.price > 0 ? (
                      <View style={styles.detailRow}>
                        <CreditCard color={theme.colors.primary} size={20} />
                        <Text style={styles.detailText}>
                          GHS {event.price} per person · pay the 30% deposit to book
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.detailRow}>
                      <MapPin color={theme.colors.primary} size={20} />
                      <Text style={styles.detailText}>
                        Instructor: {event.instructor}
                      </Text>
                    </View>
                  </View>

                  {event.currentParticipants >= event.maxParticipants ? (
                    <View style={styles.fullBadge}>
                      <Text style={styles.fullText}>Event Full</Text>
                    </View>
                  ) : (
                    <Button
                      title="Book This Event"
                      onPress={() => openBookingModal(event)}
                      style={styles.bookButton}
                    />
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
      <FloatingWhatsApp />

      <Modal
        visible={bookingModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeBookingModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Book Event</Text>
              <TouchableOpacity onPress={closeBookingModal}>
                <X color={theme.colors.text} size={24} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {selectedEvent && (
                <View style={styles.eventSummary}>
                  <Text style={styles.eventSummaryTitle}>{selectedEvent.title}</Text>
                  <Text style={styles.eventSummaryDetail}>
                    {formatDate(selectedEvent.date)} at {selectedEvent.time}
                  </Text>
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Name *</Text>
                <TextInput
                  style={styles.formInput}
                  value={bookingForm.name}
                  onChangeText={(text) => setBookingForm({ ...bookingForm, name: text })}
                  placeholder="Enter your full name"
                  placeholderTextColor={theme.colors.textLight}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Phone Number *</Text>
                <TextInput
                  style={styles.formInput}
                  value={bookingForm.phone}
                  onChangeText={(text) => setBookingForm({ ...bookingForm, phone: text })}
                  placeholder=""
                  keyboardType="phone-pad"
                  placeholderTextColor={theme.colors.textLight}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Email Address *</Text>
                <TextInput
                  style={styles.formInput}
                  value={bookingForm.email}
                  onChangeText={(text) => setBookingForm({ ...bookingForm, email: text })}
                  placeholder="Enter your email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor={theme.colors.textLight}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Number of Persons *</Text>
                <TextInput
                  style={styles.formInput}
                  value={bookingForm.numberOfPersons}
                  onChangeText={(text) =>
                    setBookingForm({ ...bookingForm, numberOfPersons: text })
                  }
                  placeholder="1 to 100"
                  keyboardType="number-pad"
                  placeholderTextColor={theme.colors.textLight}
                />
              </View>

              {modalPrice > 0 ? (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Payment</Text>
                  <Text style={styles.infoText}>Estimated total: GHS {modalTotal.toFixed(2)}</Text>
                  <Text style={styles.infoText}>Deposit (30%): GHS {modalDeposit.toFixed(2)}</Text>
                  <Text style={styles.infoText}>Service charge (Paystack fee): GHS {Math.max(modalCharge - modalDeposit, 0).toFixed(2)}</Text>
                  <Text style={styles.infoText}>Total paid today: GHS {modalCharge.toFixed(2)}</Text>
                  <Text style={styles.infoText}>The balance is paid at Happy Art before the event.</Text>
                </View>
              ) : (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Payment</Text>
                  <Text style={styles.infoText}>
                    This event has no ticket price set yet, so booking is confirmed on WhatsApp for now.
                  </Text>
                </View>
              )}

              {!!modalPrice && (
                <>
                  <DisclaimerCard compact />
                  <TouchableOpacity onPress={() => setAgreed(!agreed)} activeOpacity={0.7} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: theme.spacing.sm }}>
                    <View style={{ width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: agreed ? theme.colors.primary : 'transparent' }} />
                    <Text style={[styles.infoText, { flex: 1 }]}>I have read and accept the Happy Art disclaimer</Text>
                  </TouchableOpacity>
                </>
              )}

              <View style={styles.infoBox}>
                <Text style={styles.infoTitle}>Studio Hours</Text>
                <Text style={styles.infoText}>Monday - Saturday: 1:00 PM - 5:30 PM</Text>
                <Text style={styles.infoText}>(Closed Wednesdays & Sundays)</Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelButton} onPress={closeBookingModal}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, isSubmitting && { opacity: 0.6 }]}
                onPress={handleBookEvent}
                disabled={isSubmitting}
              >
                <Text style={styles.submitButtonText}>
                  {isSubmitting ? 'Please wait...' : modalPrice > 0 ? 'Pay 30% to Reserve Your Slot' : 'Submit via WhatsApp'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  scrollView: {
    flex: 1,
  },

  hero: {
    backgroundColor: theme.colors.accent,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  heroSubtitle: {
    fontSize: 14,
    color: theme.colors.textLight,
    textAlign: 'center',
    maxWidth: 600,
  },
  content: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  contentLarge: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  eventCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    ...theme.shadows.lg,
  },
  eventCardMedium: {
    width: '100%',
  },
  eventCardLarge: {
    width: '48%',
  },
  eventImage: {
    width: '100%',
    aspectRatio: 1.5,
    backgroundColor: '#F5F0EB',
  },
  eventContent: {
    padding: theme.spacing.md,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.full,
    marginBottom: theme.spacing.md,
  },
  categoryText: {
    color: theme.colors.white,
    fontSize: 12,
    fontWeight: '600' as const,
    textTransform: 'uppercase',
  },
  eventTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
    marginBottom: theme.spacing.sm,
  },
  eventDescription: {
    fontSize: 15,
    lineHeight: 22,
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  eventDetails: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  detailText: {
    fontSize: 14,
    color: theme.colors.text,
    flex: 1,
  },
  bookButton: {
    marginTop: theme.spacing.md,
  },
  fullBadge: {
    backgroundColor: theme.colors.textLight,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  fullText: {
    color: theme.colors.white,
    fontSize: 16,
    fontWeight: '600' as const,
  },
  emptyState: {
    padding: theme.spacing.xxl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
    marginBottom: theme.spacing.sm,
  },
  emptyText: {
    fontSize: 16,
    color: theme.colors.textLight,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: theme.colors.text,
  },
  modalBody: {
    padding: theme.spacing.lg,
  },
  eventSummary: {
    backgroundColor: theme.colors.accent,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.lg,
  },
  eventSummaryTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
    marginBottom: theme.spacing.xs,
  },
  eventSummaryDetail: {
    fontSize: 14,
    color: theme.colors.textLight,
  },
  formGroup: {
    marginBottom: theme.spacing.md,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
  },
  formInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    fontSize: 16,
    color: theme.colors.text,
    backgroundColor: theme.colors.white,
  },
  infoBox: {
    backgroundColor: theme.colors.accent,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    gap: theme.spacing.xs,
    marginTop: theme.spacing.md,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
  },
  infoText: {
    fontSize: 14,
    color: theme.colors.textLight,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  cancelButton: {
    flex: 1,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  receiptCard: {
    backgroundColor: theme.colors.accent,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    gap: theme.spacing.xs,
  },
  receiptTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: theme.colors.secondary,
    marginBottom: theme.spacing.sm,
  },
  receiptText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: theme.colors.text,
  },
  submitButton: {
    flex: 1,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: theme.colors.white,
  },
});
