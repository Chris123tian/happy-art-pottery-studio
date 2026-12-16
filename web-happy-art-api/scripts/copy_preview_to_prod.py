import sys, json, urllib.request, urllib.error
pw = sys.stdin.read().strip()
SRC = "https://zonel76zu1jyigyqonsw3-web-happy-art-api.rork.live"
DST = "https://happy-art-pottery-studio-w0jnasy.rork.app"
COLS = ["settings","classes","instructors","gallery","events","testimonials","shop","reviews","bookings","messages"]
def call(base, method, path, body=None, token=None):
    req = urllib.request.Request(base+path, method=method)
    data = None
    if body is not None:
        data = json.dumps(body).encode(); req.add_header("Content-Type","application/json")
    if token: req.add_header("Authorization", f"Bearer {token}")
    req.add_header("User-Agent","Mozilla/5.0")
    try:
        with urllib.request.urlopen(req, data=data) as r: return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, e.read()

st,b = call(SRC,"POST","/api/login",{"email":"happyartghana@gmail.com","password":pw}); tok=json.loads(b)["token"]
st,b = call(DST,"POST","/api/login",{"email":"happyartghana@gmail.com","password":pw}); dtok=json.loads(b)["token"]
print("logins", st)
data={}
for c in COLS:
    st,b = call(SRC,"GET",f"/api/c/{c}",token=tok)
    rows=json.loads(b) if st==200 else []
    data[c]=rows; print(c, len(rows))
st,b = call(DST,"POST","/api/admin/import",data,token=dtok)
print("import", st, b[:100])
st,b = call(DST,"GET","/api/c/classes"); print("prod classes", st, len(json.loads(b)))
st,b = call(DST,"GET","/api/c/settings"); s=json.loads(b)[0]; print("prod email", s.get("email")); print("prod potPainting items", [(i.get("label"),i.get("amount")) for i in s.get("priceList",{}).get("potPainting",{}).get("items",[])])
