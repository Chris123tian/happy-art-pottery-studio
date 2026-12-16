"""Replace class images that pointed at the shut-off Firebase Storage (HTTP 402)
with the matching real photos the admin already uploaded for the services.

Usage: rork env get ADMIN_PASSWORD --reveal | python3 scripts/fix_dead_class_images.py
Updates both the preview and production backends. Instructor photos are left
for the admin to re-upload (they are portraits of specific people).
"""
import json
import sys
import urllib.request

BACKENDS = [
    "https://zonel76zu1jyigyqonsw3-web-happy-art-api.rork.live",
    "https://happy-art-pottery-studio-w0jnasy.rork.app",
]
EMAIL = "happyartghana@gmail.com"
# class id -> settings service id whose real photo matches
MAPPING = {
    "1768491406409": "service-2",  # Pot painting -> Pot Painting service photo
    "1768492812490": "service-1",  # Wheel Mastery -> Wheel Throwing service photo
}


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
        settings = call("GET", f"{base}/api/c/settings")
        s = settings[0] if isinstance(settings, list) else settings
        service_images = {x.get("id"): x.get("image") for x in s.get("services", [])}
        classes = {c["id"]: c for c in call("GET", f"{base}/api/c/classes")}
        for class_id, service_id in MAPPING.items():
            c = classes.get(class_id)
            img = service_images.get(service_id)
            if not c or not img:
                print(base, class_id, "skipped (missing class or service image)")
                continue
            if "firebase" not in (c.get("image") or ""):
                print(base, class_id, "already fine")
                continue
            call("PATCH", f"{base}/api/c/classes/{class_id}", {"image": img}, token)
            print(base, class_id, "->", service_id)


if __name__ == "__main__":
    main()
