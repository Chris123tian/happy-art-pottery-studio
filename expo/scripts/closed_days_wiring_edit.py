import pathlib
def edit(path, pairs):
    p = pathlib.Path(path); s = p.read_text()
    for old, new in pairs:
        assert s.count(old) == 1, f"{path}: count {s.count(old)} for {old[:90]!r}"
        s = s.replace(old, new)
    p.write_text(s); print("edited", path)

# ---- booking.tsx ----
edit("expo/app/booking.tsx", [
    ("""import { DisclaimerCard } from '@/components/DisclaimerCard';""",
     """import { DisclaimerCard } from '@/components/DisclaimerCard';
import { ClosedDaysNotice } from '@/components/ClosedDaysNotice';
import { findClosedDay, closedDayMessage, toLocalISODate } from '@/services/closedDays';"""),
    ("""  const isDateDisabled = useCallback((day: number) => {
    const date = new Date(calendarYear, calendarMonth, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) return true;
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 3) return true;
    return false;
  }, [calendarMonth, calendarYear]);""",
     """  const isDateDisabled = useCallback((day: number) => {
    const date = new Date(calendarYear, calendarMonth, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) return true;
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 3) return true;
    // Days the admin has marked closed (e.g. holidays) cannot be picked at all.
    if (findClosedDay(settings, toLocalISODate(date))) return true;
    return false;
  }, [calendarMonth, calendarYear, settings]);"""),
    ("""    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      notify('Please enter a valid email address.');
      return;
    }
""",
     """    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      notify('Please enter a valid email address.');
      return;
    }
    const closedDay = findClosedDay(settings, toLocalISODate(selectedDate));
    if (closedDay) {
      notify(closedDayMessage(closedDay));
      return;
    }
"""),
    ("""          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Studio Hours</Text>""",
     """          <ClosedDaysNotice settings={settings} />

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Studio Hours</Text>"""),
])

# calendar legend: add closed-days line (find exact legend text)
p = pathlib.Path("expo/app/booking.tsx"); s = p.read_text()
if "Closed (Wed & Sun)" in s:
    s = s.replace("""<Text style={styles.legendText}>Closed (Wed & Sun)</Text>""",
                  """<Text style={styles.legendText}>Closed (Wed & Sun + marked closed days)</Text>""")
    p.write_text(s); print("legend updated")
else:
    print("legend text not found, skipped")

# ---- events.tsx ----
edit("expo/app/events.tsx", [
    ("""import { DisclaimerCard } from '@/components/DisclaimerCard';""",
     """import { DisclaimerCard } from '@/components/DisclaimerCard';
import { ClosedDaysNotice } from '@/components/ClosedDaysNotice';
import { findClosedDay, closedDayMessage } from '@/services/closedDays';"""),
    ("""  const { events: rawEvents } = useData();""",
     """  const { events: rawEvents, settings } = useData();"""),
    ("""    if (!(persons >= 1) || (selectedEvent.maxParticipants > 0 && persons > remaining)) {
      notify(`Please enter 1 to ${Math.max(remaining, 0)} person(s) for this event.`);
      return;
    }
""",
     """    if (!(persons >= 1) || (selectedEvent.maxParticipants > 0 && persons > remaining)) {
      notify(`Please enter 1 to ${Math.max(remaining, 0)} person(s) for this event.`);
      return;
    }
    const closedDay = findClosedDay(settings, toISODate(selectedEvent.date));
    if (closedDay) {
      notify(closedDayMessage(closedDay));
      return;
    }
"""),
    ("""        {receipt && (""",
     """        <ClosedDaysNotice settings={settings} />

        {receipt && ("""),
])

# ---- index.tsx (home) ----
edit("expo/app/index.tsx", [
    ("""import { DisclaimerCard } from '@/components/DisclaimerCard';""",
     """import { DisclaimerCard } from '@/components/DisclaimerCard';
import { ClosedDaysNotice } from '@/components/ClosedDaysNotice';"""),
    ("""        {/* STATS BANNER - Animated Color Cycle & Horizontal Motion Shimmer */}
        <AnimatedStatsBanner isExtraLarge={isExtraLarge} />
""",
     """        {/* STATS BANNER - Animated Color Cycle & Horizontal Motion Shimmer */}
        <AnimatedStatsBanner isExtraLarge={isExtraLarge} />

        <ClosedDaysNotice settings={displaySettings} />
"""),
])

# ---- admin dashboard card ----
p = pathlib.Path("expo/app/admin/dashboard.tsx"); s = p.read_text()
print([l for l in s.splitlines() if "from 'lucide-react-native'" in l])
