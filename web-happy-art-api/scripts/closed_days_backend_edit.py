import pathlib
p = pathlib.Path("web-happy-art-api/index.ts"); s = p.read_text()

# helper before estimateTotal
anchor = "function estimateTotal(priceList: any, classType: string, persons: number, dateISO: string): number {"
assert s.count(anchor) == 1
helper = """// Admin-managed closed days live on the settings doc: [{ dateISO: 'YYYY-MM-DD', message }].
// Customers must not book or pay a deposit for these days.
function findClosedDay(settings: any, dateISO: any) {
  const iso = String(dateISO || "");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(iso) || !Array.isArray(settings?.closedDays)) return null;
  return settings.closedDays.find((d: any) => String(d?.dateISO) === iso) || null;
}
function closedDayMessage(day: any) {
  const msg = String(day?.message || "").trim();
  return msg || "Happy Art is closed on this day. Please choose another day — bookings and 30% deposit payments cannot be made for this day.";
}

"""
s = s.replace(anchor, helper + anchor)

# Paystack initialize: refuse before pricing/payment
old = """        const settings = (await store.list("settings"))[0];
        const persons = Number(booking.numberOfPersons) || 1;"""
assert s.count(old) == 1
s = s.replace(old, """        const settings = (await store.list("settings"))[0];
        const closedInit = findClosedDay(settings, booking.dateISO);
        if (closedInit) return json(req, { error: "closed_day", message: closedDayMessage(closedInit) }, 400);
        const persons = Number(booking.numberOfPersons) || 1;""")

# public booking create: refuse closed days before storing
old2 = """              if (!String(body.name || "").trim() || !String(body.phone || "").trim() || !/^\\S+@\\S+\\.\\S+$/.test(String(body.email || "")) || !okDate || !(persons >= 1 && persons <= 200)) {
                return json(req, { error: "invalid_booking" }, 400);
              }
              body.numberOfPersons = Math.round(persons);"""
assert s.count(old2) == 1, s.count(old2)
s = s.replace(old2, """              if (!String(body.name || "").trim() || !String(body.phone || "").trim() || !/^\\S+@\\S+\\.\\S+$/.test(String(body.email || "")) || !okDate || !(persons >= 1 && persons <= 200)) {
                return json(req, { error: "invalid_booking" }, 400);
              }
              body.numberOfPersons = Math.round(persons);
              const closedBooking = findClosedDay((await store.list("settings"))[0], body.dateISO);
              if (closedBooking) return json(req, { error: "closed_day", message: closedDayMessage(closedBooking) }, 400);""")
p.write_text(s); print("backend ok")
