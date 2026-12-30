import pathlib
def edit(path, pairs):
    p = pathlib.Path(path); s = p.read_text()
    for old, new in pairs:
        assert s.count(old) == 1, f"{path}: count {s.count(old)} for {old[:80]!r}"
        s = s.replace(old, new)
    p.write_text(s); print("edited", path)

# booking.tsx: drop the agreed tick-box step; disclaimer card stays visible on the form.
edit("expo/app/booking.tsx", [
    ("""  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
""",
     """  const [email, setEmail] = useState('');
"""),
    ("""    if (!agreed) {
      notify('Please accept the Happy Art disclaimer to continue.');
      return;
    }

""", ""),
    ("""          <TouchableOpacity onPress={() => setAgreed(!agreed)} activeOpacity={0.7} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <View style={{ width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: agreed ? theme.colors.primary : 'transparent' }} />
            <Text style={[styles.infoText, { flex: 1 }]}>I have read and accept the Happy Art disclaimer</Text>
          </TouchableOpacity>

""", ""),
    ("""onPress={() => { setReceipt(null); setName(''); setPhone(''); setEmail(''); setAgreed(false); setNumberOfPersons('1'); setSelectedDate(null); setTime(''); }}""",
     """onPress={() => { setReceipt(null); setName(''); setPhone(''); setEmail(''); setNumberOfPersons('1'); setSelectedDate(null); setTime(''); }}"""),
])

# events.tsx: drop the agreed tick-box step; disclaimer card now shows for every event.
edit("expo/app/events.tsx", [
    ("""  const [agreed, setAgreed] = useState(false);
""", ""),
    ("""    setAgreed(false);
""", ""),
    ("""    if (!agreed) {
      notify('Please accept the Happy Art disclaimer to continue.');
      return;
    }
""", ""),
    ("""              {!!modalPrice && (
                <>
                  <DisclaimerCard compact />
                  <TouchableOpacity onPress={() => setAgreed(!agreed)} activeOpacity={0.7} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: theme.spacing.sm }}>
                    <View style={{ width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: agreed ? theme.colors.primary : 'transparent' }} />
                    <Text style={[styles.infoText, { flex: 1 }]}>I have read and accept the Happy Art disclaimer</Text>
                  </TouchableOpacity>
                </>
              )}""",
     """              <DisclaimerCard compact />"""),
])
