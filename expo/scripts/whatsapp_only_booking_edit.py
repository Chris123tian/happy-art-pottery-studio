import pathlib
def edit(path, pairs):
    p = pathlib.Path(path); s = p.read_text()
    for old, new in pairs:
        assert s.count(old) == 1, f"{path}: count {s.count(old)} for {old[:80]!r}"
        s = s.replace(old, new)
    p.write_text(s); print("edited", path)

edit("expo/app/booking.tsx", [
    (r'''import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BACKEND_URL, apiFetch } from '@/services/api';''',
     r'''import { apiFetch } from '@/services/api';'''),
    (r'''  const [receipt, setReceipt] = useState<any>(null);
  const [verifying, setVerifying] = useState(false);
  const params = useLocalSearchParams<{ reference?: string; trxref?: string }>();
''',
     r'''  const [receipt, setReceipt] = useState<any>(null);
'''),
])

# booking: replace sendReceipt..verifyPayment..useEffect block by slicing
p = pathlib.Path("expo/app/booking.tsx"); s = p.read_text()
a = s.index("  const sendReceiptToWhatsApp = useCallback(async (b: any) => {")
b = s.index("  const handleSubmit = async () => {")
new_block = r'''  // Bookings go straight to Happy Art on WhatsApp (233244311110) with a receipt-style
  // summary the customer then sends. There is no online payment step and no choice.
  const sendBookingToWhatsApp = useCallback(async (b: any) => {
    const text = `NEW BOOKING - Happy Art\n\nReceipt No: ${b.receiptNumber}\nName: ${b.name}\nPhone: ${b.phone}\nEmail: ${b.email || ''}\nClass: ${b.classType}\nPersons: ${b.numberOfPersons}\nDate: ${b.date} (${b.day})\nTime: ${b.time || ''}\n\nPlease confirm my booking. I understand a 30% deposit is due to reserve my slot. I will pay by Mobile Money to 0243418149 (Mariam Ideall) or cash at Happy Art, and I will send my payment receipt screenshot here on WhatsApp. Thank you!`;
    const url = `https://wa.me/233244311110?text=${encodeURIComponent(text)}`;
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(url, '_blank');
      } else {
        await Linking.openURL(url);
      }
    } catch (e) {
      console.warn('[Booking] WhatsApp open failed', e);
    }
  }, []);

'''
s = s[:a] + new_block + s[b:]

# booking submit body slice
a = s.index("    setIsSubmitting(true);")
b = s.index("  if (receipt) {")
new_submit = r'''    setIsSubmitting(true);
    const bookingId = Date.now().toString();
    const summary = {
      id: bookingId,
      receiptNumber: `HA-${bookingId.slice(-6)}`,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      numberOfPersons: parseInt(numberOfPersons, 10) || 1,
      date: formattedDate,
      day: formattedDay,
      time,
      classType,
    };
    try {
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateISO = `${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}`;
      await apiFetch<any>('/api/c/bookings', {
        method: 'POST',
        body: JSON.stringify({
          ...summary,
          dateISO,
          bookingMethod: 'whatsapp',
          status: 'pending',
          createdAt: new Date().toISOString(),
        }),
      });
    } catch (error: any) {
      // The WhatsApp message below still reaches Happy Art directly, so never block on the save.
      console.warn('[Booking] Could not save booking, sending via WhatsApp only:', error?.message || error);
    } finally {
      setIsSubmitting(false);
    }
    setReceipt(summary);
    await sendBookingToWhatsApp(summary);
  };

'''
s = s[:a] + new_submit + s[b:]
p.write_text(s); print("booking core done")

edit("expo/app/booking.tsx", [
    (r'''          <View style={styles.infoBox}>
            <Text style={styles.title}>Booking Confirmed</Text>''',
     r'''          <View style={styles.infoBox}>
            <Text style={styles.title}>Booking Submitted</Text>'''),
    (r'''            <Text style={styles.infoText}>Estimated total: GHS {receipt.totalEstimate}</Text>
            <Text style={styles.infoText}>Deposit (30%): GHS {receipt.depositAmount}</Text>
            <Text style={styles.infoText}>Service charge: GHS {receipt.serviceCharge ?? 0}</Text>
            <Text style={styles.infoText}>Total paid: GHS {receipt.chargeAmount ?? receipt.depositAmount}</Text>
            <Text style={styles.infoText}>Reference: {receipt.paymentReference}</Text>
          </View>
          <View style={{ height: theme.spacing.md }} />
          <Button title="Send receipt to Happy Art on WhatsApp" onPress={() => sendReceiptToWhatsApp(receipt)} />''',
     r'''            <Text style={styles.infoText}>Your booking details have been sent to Happy Art on WhatsApp. Please pay the 30% deposit by Mobile Money to 0243418149 (Mariam Ideall) or cash at Happy Art, then send your payment receipt screenshot on WhatsApp to complete your booking.</Text>
          </View>
          <View style={{ height: theme.spacing.md }} />
          <Button title="Send my booking to Happy Art on WhatsApp" onPress={() => sendBookingToWhatsApp(receipt)} />'''),
    (r'''            Fill in the form and pay a 30% deposit securely with Paystack to confirm your booking''',
     r'''            Fill in the form and submit your booking on WhatsApp to Happy Art'''),
    (r'''          <Button
            title={verifying ? 'Confirming payment...' : isSubmitting ? 'Please wait...' : 'Pay 30% to Reserve Your Slot'}
            onPress={handleSubmit}
            disabled={isSubmitting || verifying}
          />''',
     r'''          <Text style={styles.infoText}>Submitting opens WhatsApp to Happy Art with your booking details. A 30% deposit is due to reserve your slot - pay by Mobile Money to 0243418149 (Mariam Ideall) or cash, and send your payment receipt screenshot on WhatsApp.</Text>
          <Button
            title={isSubmitting ? 'Please wait...' : 'Submit Booking via WhatsApp'}
            onPress={handleSubmit}
            disabled={isSubmitting}
          />'''),
])

# ---------- events.tsx ----------
edit("expo/app/events.tsx", [
    (r'''import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BACKEND_URL, apiFetch } from '@/services/api';''',
     r'''import { apiFetch } from '@/services/api';'''),
    (r'''  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const params = useLocalSearchParams<{ reference?: string; trxref?: string }>();
''',
     r'''  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
'''),
])

p = pathlib.Path("expo/app/events.tsx"); s = p.read_text()
a = s.index("  const sendReceiptToWhatsApp = useCallback(async (b: any) => {")
b = s.index("  const closeBookingModal = useCallback(() => {")
new_block = r'''  // Event bookings go straight to Happy Art on WhatsApp (233244311110) with a
  // receipt-style summary. There is no online payment step and no choice - the
  // same for every event, priced or not.
  const sendBookingToWhatsApp = useCallback(async (b: any) => {
    const priceLine = b.totalEstimate ? `\nTicket total: GHS ${b.totalEstimate}\nDeposit (30%) due: GHS ${b.depositAmount}` : '';
    const text = `NEW EVENT BOOKING - Happy Art\n\nReceipt No: ${b.receiptNumber}\nName: ${b.name}\nPhone: ${b.phone}\nEmail: ${b.email || ''}\nEvent: ${b.eventTitle || b.classType}\nPersons: ${b.numberOfPersons}\nDate: ${b.date} (${b.day})\nTime: ${b.time || ''}${priceLine}\n\nPlease confirm my booking. I will pay the 30% deposit by Mobile Money to 0243418149 (Mariam Ideall) or cash at Happy Art, and I will send my payment receipt screenshot here on WhatsApp. Thank you!`;
    const url = `https://wa.me/233244311110?text=${encodeURIComponent(text)}`;
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(url, '_blank');
      } else {
        await Linking.openURL(url);
      }
    } catch (e) {
      console.warn('[Events] WhatsApp open failed', e);
    }
  }, []);

'''
s = s[:a] + new_block + s[b:]

# handleBookEvent: from price branch to modalPersons const
a = s.index("    const price = Number(selectedEvent.price) || 0;")
b = s.index("  const modalPersons = parseInt(bookingForm.numberOfPersons, 10) || 0;")
new_body = r'''    if (!bookingForm.email || !/^\S+@\S+\.\S+$/.test(bookingForm.email.trim())) {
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
    const bookingId = Date.now().toString();
    const price = Number(selectedEvent.price) || 0;
    const totalEstimate = price > 0 ? Math.round(price * persons * 100) / 100 : 0;
    const [y, mo, da] = dateISO.split('-').map(Number);
    const eventDate = new Date(y, mo - 1, da);
    const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const summary = {
      id: bookingId,
      receiptNumber: `HA-${bookingId.slice(-6)}`,
      name: bookingForm.name.trim(),
      phone: bookingForm.phone.trim(),
      email: bookingForm.email.trim(),
      numberOfPersons: persons,
      date: formatDate(selectedEvent.date),
      day: FULL_DAYS[eventDate.getDay()],
      time: selectedEvent.time,
      classType: `Event: ${selectedEvent.title}`,
      eventTitle: selectedEvent.title,
      totalEstimate: totalEstimate || undefined,
      depositAmount: totalEstimate > 0 ? Math.round(totalEstimate * 0.3 * 100) / 100 : undefined,
    };
    try {
      await apiFetch<any>('/api/c/bookings', {
        method: 'POST',
        body: JSON.stringify({
          ...summary,
          dateISO,
          bookingType: 'event',
          eventId: selectedEvent.id,
          bookingMethod: 'whatsapp',
          status: 'pending',
          createdAt: new Date().toISOString(),
        }),
      });
    } catch (error: any) {
      // The WhatsApp message below still reaches Happy Art directly, so never block on the save.
      console.warn('[Events] Could not save booking, sending via WhatsApp only:', error?.message || error);
    } finally {
      setIsSubmitting(false);
    }
    setReceipt(summary);
    closeBookingModal();
    await sendBookingToWhatsApp(summary);
  };

'''
s = s[:a] + new_body + s[b:]
p.write_text(s); print("events core done")

edit("expo/app/events.tsx", [
    (r'''  const modalCharge = modalDeposit > 0 ? Math.ceil((modalDeposit / (1 - 0.0195)) * 100) / 100 : 0;
''', ''),
    (r'''              <Text style={styles.receiptTitle}>Booking Confirmed</Text>''',
     r'''              <Text style={styles.receiptTitle}>Booking Submitted</Text>'''),
    (r'''              <Text style={styles.receiptText}>Estimated total: GHS {receipt.totalEstimate}</Text>
              <Text style={styles.receiptText}>Deposit (30%): GHS {receipt.depositAmount}</Text>
              <Text style={styles.receiptText}>Service charge: GHS {receipt.serviceCharge ?? 0}</Text>
              <Text style={styles.receiptText}>Total paid: GHS {receipt.chargeAmount ?? receipt.depositAmount}</Text>
              <Text style={styles.receiptText}>Reference: {receipt.paymentReference}</Text>
            </View>
            <View style={{ height: theme.spacing.sm }} />
            <Button title="Send receipt to Happy Art on WhatsApp" onPress={() => sendReceiptToWhatsApp(receipt)} />''',
     r'''              {!!receipt.totalEstimate && <Text style={styles.receiptText}>Ticket total: GHS {receipt.totalEstimate} · Deposit (30%): GHS {receipt.depositAmount}</Text>}
              <Text style={styles.receiptText}>Your booking details have been sent to Happy Art on WhatsApp. Please send your payment receipt screenshot there to complete your booking.</Text>
            </View>
            <View style={{ height: theme.spacing.sm }} />
            <Button title="Send my booking to Happy Art on WhatsApp" onPress={() => sendBookingToWhatsApp(receipt)} />'''),
    (r'''        {verifying && (
          <Text style={{ textAlign: 'center', padding: theme.spacing.md, color: theme.colors.textLight }}>
            Confirming your payment...
          </Text>
        )}

''', ''),
    (r'''                          GHS {event.price} per person · pay the 30% deposit to book''',
     r'''                          GHS {event.price} per person'''),
    (r'''                  {isSubmitting ? 'Please wait...' : modalPrice > 0 ? 'Pay 30% to Reserve Your Slot' : 'Submit via WhatsApp'}''',
     r'''                  {isSubmitting ? 'Please wait...' : 'Submit via WhatsApp'}'''),
])

# events payment info box + disclaimer: slice between modalPrice ternary start and Studio Hours infoBox
p = pathlib.Path("expo/app/events.tsx"); s = p.read_text()
a = s.index("              {modalPrice > 0 ? (")
b = s.index("              <View style={styles.infoBox}>\n                <Text style={styles.infoTitle}>Studio Hours</Text>")
new_box = r'''              <View style={styles.infoBox}>
                <Text style={styles.infoTitle}>Booking on WhatsApp</Text>
                {modalPrice > 0 ? (
                  <>
                    <Text style={styles.infoText}>Ticket total: GHS {modalTotal.toFixed(2)} · Deposit (30%) due: GHS {modalDeposit.toFixed(2)}</Text>
                    <Text style={styles.infoText}>The balance is paid at Happy Art before the event.</Text>
                  </>
                ) : null}
                <Text style={styles.infoText}>Submitting opens WhatsApp to Happy Art with your booking details. Please pay the 30% deposit by Mobile Money to 0243418149 (Mariam Ideall) or cash, and send your payment receipt screenshot on WhatsApp.</Text>
              </View>

              <DisclaimerCard compact />
              <TouchableOpacity onPress={() => setAgreed(!agreed)} activeOpacity={0.7} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: theme.spacing.sm }}>
                <View style={{ width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: agreed ? theme.colors.primary : 'transparent' }} />
                <Text style={[styles.infoText, { flex: 1 }]}>I have read and accept the Happy Art disclaimer</Text>
              </TouchableOpacity>

'''
s = s[:a] + new_box + s[b:]
p.write_text(s); print("events info box done")
