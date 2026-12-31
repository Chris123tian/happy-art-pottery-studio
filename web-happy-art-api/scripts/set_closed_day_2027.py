import json, sys, urllib.request, urllib.error
BASE = "https://happy-art-pottery-studio-w0jnasy.rork.app"
def call(m, p, b=None, t=None):
    r = urllib.request.Request(BASE + p, data=json.dumps(b).encode() if b is not None else None, method=m)
    r.add_header("Content-Type", "application/json"); r.add_header("User-Agent", "ha-closed-days/1.0")
    if t: r.add_header("Authorization", "Bearer " + t)
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b"null")
        except Exception: return e.code, None
pw = sys.stdin.read().strip()
_, login = call("POST", "/api/login", {"email": "happyartghana@gmail.com", "password": pw})
tok = login.get("token") if isinstance(login, dict) else None
assert tok, "login failed"
_, rows = call("GET", "/api/c/settings")
settings = rows[0]
days = settings.get("closedDays") or []
entry = {"dateISO": "2027-01-01", "message": "Happy Art is closed on January 1, 2027 (New Year's Day). Please choose another day - bookings and 30% deposit payments cannot be made for this day."}
days = [d for d in days if d.get("dateISO") != "2027-01-01"] + [entry]
st, out = call("PATCH", f"/api/c/settings/{settings['id']}", {"closedDays": days}, t=tok)
print("patch:", st, "closedDays now:", [d.get("dateISO") for d in (out.get("closedDays") or [])] if isinstance(out, dict) else out)
