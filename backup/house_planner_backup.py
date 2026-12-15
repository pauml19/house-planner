#!/usr/bin/env python3
"""Monthly backup of House Planner's Firestore data to a JSON file.

Runs on the homelab server from cron. Signs in as the read-only backup account
(see firestore.rules), reads every collection, and writes
~/backups/house-planner/house-planner-YYYY-MM-DD.json, keeping the newest 24.

Credentials live in ~/.config/house-planner/backup.env (chmod 600):
    HP_EMAIL=...
    HP_PASSWORD=...
Standard library only.
"""
import datetime
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

# Public Firebase web config (same values the website ships).
API_KEY = "AIzaSyD9qS9RhA6HyeV09BWCAhzrcgIYvmGfrVY"
PROJECT = "house-planner-c96e4"
COLLECTIONS = ["categories", "needs", "meta"]
KEEP = 24

HOME = pathlib.Path.home()
ENV_FILE = HOME / ".config" / "house-planner" / "backup.env"
OUT_DIR = HOME / "backups" / "house-planner"


def log(msg):
    print(f"{datetime.datetime.now():%Y-%m-%d %H:%M:%S} {msg}", flush=True)


def read_env(path):
    env = {}
    if not path.exists():
        return env
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip().strip('"').strip("'")
    return env


def request(url, data=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:300]
        raise SystemExit(f"HTTP {e.code} from {url.split('?')[0]}: {detail}")


def sign_in(email, password):
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}"
    res = request(url, {"email": email, "password": password, "returnSecureToken": True})
    return res["idToken"]


def plain(value):
    """Firestore REST typed value -> plain JSON value."""
    if "stringValue" in value:
        return value["stringValue"]
    if "integerValue" in value:
        return int(value["integerValue"])
    if "doubleValue" in value:
        return value["doubleValue"]
    if "booleanValue" in value:
        return value["booleanValue"]
    if "nullValue" in value:
        return None
    if "timestampValue" in value:
        return value["timestampValue"]
    if "mapValue" in value:
        return {k: plain(v) for k, v in value["mapValue"].get("fields", {}).items()}
    if "arrayValue" in value:
        return [plain(v) for v in value["arrayValue"].get("values", [])]
    return value  # geo points, references, bytes: not used by the app


def read_collection(name, token):
    base = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/{name}"
    docs, page = [], None
    while True:
        params = {"pageSize": 300}
        if page:
            params["pageToken"] = page
        res = request(f"{base}?{urllib.parse.urlencode(params)}", token=token)
        for d in res.get("documents", []):
            item = {"id": d["name"].rsplit("/", 1)[-1]}
            item.update({k: plain(v) for k, v in d.get("fields", {}).items()})
            docs.append(item)
        page = res.get("nextPageToken")
        if not page:
            return docs


def main():
    env = read_env(ENV_FILE)
    email, password = env.get("HP_EMAIL"), env.get("HP_PASSWORD")
    if not email or not password:
        raise SystemExit(f"Fill in HP_EMAIL and HP_PASSWORD in {ENV_FILE}")

    token = sign_in(email, password)
    data = {"app": "house-planner", "exportedAt": datetime.datetime.now(datetime.timezone.utc).isoformat()}
    for name in COLLECTIONS:
        data[name] = read_collection(name, token)
    data["meta"] = next((d for d in data["meta"] if d["id"] == "app"), {})

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"house-planner-{datetime.date.today():%Y-%m-%d}.json"
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    os.chmod(tmp, 0o600)
    tmp.replace(out)

    old = sorted(OUT_DIR.glob("house-planner-*.json"))[:-KEEP]
    for f in old:
        f.unlink()
    log(f"OK {out} ({len(data['needs'])} items, {len(data['categories'])} categories, {out.stat().st_size} bytes, removed {len(old)} old)")


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        log(f"FAILED {e}")
        sys.exit(1)
