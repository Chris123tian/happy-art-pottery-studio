"""Replace the TikTok link with Snapchat in settings on preview + production.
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
        token = call("POST", f"{base}/api/login", {"email": EMAIL, "password": password})["token"]
        settings = call("GET", f"{base}/api/c/settings")[0]
        social = settings.get("socialMedia") or {}
        social.pop("tiktok", None)
        if "snapchat" not in social:
            social["snapchat"] = ""
        call("PATCH", f"{base}/api/c/settings/main", {"socialMedia": social}, token)
        print(base, "socialMedia ->", social)


if __name__ == "__main__":
    main()
