"""Runtime check: event booking = 30% deposit via Paystack, priced from the event.
Creates two temporary events (one priced GHS 100, one with no price) on production,
initializes payments (creates unpaid Paystack sessions only - nothing is charged),
asserts the amounts, then deletes everything it created.
Usage: rork env get ADMIN_PASSWORD --reveal | python3 scripts/test_event_deposit.py
"""
import json, sys, urllib.request, urllib.error
BASE = "https://happy-art-pottery-studio-w0jnasy.rork.app"
EMAIL = "happyartghana@gmail.com"

def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "happy-art-event-test/1.0")
    if token: req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"null")

def main():
    password = sys.stdin.read().strip()
    _, login = call("POST", "/api/login", {"email": EMAIL, "password": password})
    token = login["token"]
    created = []
    try:
        ev = {"id": "test-event-priced", "title": "TEST EVENT PLEASE IGNORE", "description": "temp",
              "date": "2026-12-26", "time": "2:00 PM", "duration": "2 hours", "price": 100,
              "maxParticipants": 20, "currentParticipants": 0, "image": "", "instructor": "", "category": "test"}
        print("create priced event:", call("POST", "/api/c/events", ev, token)[0]); created.append(("events", ev["id"]))
        bk = {"id": "test-event-booking", "name": "Test Person", "phone": "0240000000", "email": "test@example.com",
              "numberOfPersons": 2, "date": "December 26, 2026", "dateISO": "2026-12-26", "day": "Saturday",
              "time": "2:00 PM", "classType": "Event: TEST EVENT PLEASE IGNORE", "bookingType": "event",
              "eventId": ev["id"], "eventTitle": ev["title"], "bookingMethod": "paystack", "status": "pending"}
        print("create booking:", call("POST", "/api/c/bookings", bk)[0]); created.append(("bookings", bk["id"]))
        st, init = call("POST", "/api/paystack/initialize", {"bookingId": bk["id"], "email": "test@example.com", "callbackUrl": "https://happyartghana.com/events"})
        print("initialize:", st, {k: init.get(k) for k in ("total", "deposit", "serviceCharge", "chargeAmount", "error")})
        assert init.get("total") == 200 and init.get("deposit") == 60 and init.get("chargeAmount") == 61.2, init

        ev0 = dict(ev); ev0["id"] = "test-event-noprice"; ev0["price"] = 0
        print("create unpriced event:", call("POST", "/api/c/events", ev0, token)[0]); created.append(("events", ev0["id"]))
        bk0 = dict(bk); bk0["id"] = "test-event-booking0"; bk0["eventId"] = ev0["id"]
        print("create booking0:", call("POST", "/api/c/bookings", bk0)[0]); created.append(("bookings", bk0["id"]))
        st0, init0 = call("POST", "/api/paystack/initialize", {"bookingId": bk0["id"], "email": "test@example.com", "callbackUrl": "https://happyartghana.com/events"})
        print("initialize unpriced:", st0, init0)
        assert st0 == 400 and init0.get("error") == "event_price_not_set", init0
        print("EVENT DEPOSIT TEST PASSED")
    finally:
        for col, cid in reversed(created):
            print("cleanup", col, cid, call("DELETE", f"/api/c/{col}/{cid}", token=token)[0])

if __name__ == "__main__":
    main()
