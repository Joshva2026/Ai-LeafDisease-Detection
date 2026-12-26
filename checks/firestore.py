"""Exercise local emulator rules. Never connect to a real project."""
import base64
import json
import secrets
import time

import requests

PROJECT = "demo-leafguard"
URL = f"http://127.0.0.1:8188/v1/projects/{PROJECT}/databases/(default)/documents"
session = requests.Session()
session.trust_env = False


def encode(obj):
    return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")


def check(method, path, actor, expected, user_id=None):
    headers = {}
    if actor:
        now = int(time.time())
        claims = dict(sub=actor, user_id=actor, aud=PROJECT, iat=now, exp=now+3600,
                      iss=f"https://securetoken.google.com/{PROJECT}")
        headers["Authorization"] = f"Bearer {encode(dict(alg='none'))}.{encode(claims)}."
    body = {"fields": {"userId": {"stringValue": user_id}}} if user_id else None
    response = session.request(method, f"{URL}/{path}", headers=headers, json=body, timeout=120)
    assert response.status_code == expected, (path, method, expected, response.status_code, response.text)


for collection in ("users", "plants", "scans"):
    owner = secrets.token_hex(8)
    path = f"{collection}/{owner}"
    check("PATCH", path, owner, 403, "other")
    check("PATCH", path, owner, 200, owner)
    check("GET", path, None, 403)
    check("GET", path, "other", 403)
    check("GET", path, owner, 200)
    check("PATCH", path, owner, 403, "other")
    check("PATCH", path, "other", 403, "other")
    check("PATCH", path, owner, 200, owner)
    check("DELETE", path, "other", 403)
    check("DELETE", path, owner, 200)
check("PATCH", "unknown/doc", "other", 403, "other")
print("31 Firestore checks passed")
