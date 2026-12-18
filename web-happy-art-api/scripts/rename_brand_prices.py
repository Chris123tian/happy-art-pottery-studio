"""Rename studioName to Happy Art and blank the Pot Painting title (preview + production).
Snapchat is left empty (no button shows) until the admin pastes the real
Snapchat link in Admin > Settings — we don't guess a handle.
Usage: rork env get ADMIN_PASSWORD --reveal | python3 scripts/swap_tiktok_snapchat.py
"""
import json
import sys
import urllib.request

BACKENDS = [
    "https://zonel76zu1jyigyqonsw3-web-happy-art-api.rork.live",
    "https://happy-art-pottery-studio-w0jnasy.rork.app",
]
EMAIL = "happyartghana@gmail.com"


def call(method, url, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "happy-art-fix/1.0")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or b"null")


def main():
    password = sys.stdin.read().strip()
    for base in BACKENDS:
        login = call("POST", f"{base}/api/login", {"email": EMAIL, "password": password})
        token = login["token"]
        settings = call("GET", f"{base}/api/c/settings")[0]
        pl = settings.get("priceList") or {}
        pp = pl.get("potPainting") or {}
        pp["title"] = ""
        pl["potPainting"] = pp
        call("PATCH", f"{base}/api/c/settings/main", {"studioName": "Happy Art", "priceList": pl}, token)
        print(base, "updated")


if __name__ == "__main__":
    main()
