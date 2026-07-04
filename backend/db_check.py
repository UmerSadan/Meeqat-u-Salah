# -*- coding: utf-8 -*-
"""
Masjid App - Backend & Database Health Check Script
Run with: venv\Scripts\python.exe db_check.py
"""
import urllib.request
import urllib.error
import json

BASE = "http://localhost:5000"

def call(path, method="GET", payload=None):
    url = BASE + path
    data = json.dumps(payload).encode() if payload else None
    headers = {"Content-Type": "application/json"}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())
    except Exception as ex:
        return 0, {"error": str(ex)}

def section(title):
    print(f"\n{'='*55}")
    print(f"  {title}")
    print('='*55)

def ok(msg):  print(f"  [OK]   {msg}")
def fail(msg): print(f"  [FAIL] {msg}")
def info(msg): print(f"  [INFO] {msg}")

# ── 1. Health Check ─────────────────────────────────────
section("1. HEALTH CHECK")
status, data = call("/api/health")
if status == 200 and data.get("status") == "healthy":
    ok(f"Backend is healthy - {data['message']}")
else:
    fail(f"Health check failed ({status}): {data}")

# ── 2. Fetch All Mosques (DB Read) ───────────────────────
section("2. DATABASE READ — All Mosques")
status, mosques = call("/api/mosques")
if status == 200 and isinstance(mosques, list):
    ok(f"Fetched {len(mosques)} mosque(s) from SQLite DB")
    for m in mosques:
        admin_str = "Has Admin [Y]" if m.get("has_admin") else "No Admin"
        print(f"     [{m['id']}] {m['name']} ({m['city']}) | "
              f"Fajr:{m['fajr']} Dhuhr:{m['dhuhr']} Maghrib:{m['maghrib']} Isha:{m['isha']} | {admin_str}")
else:
    fail(f"Failed to fetch mosques ({status}): {mosques}")

# ── 3. Fetch Single Mosque by ID ─────────────────────────
section("3. DATABASE READ — Single Mosque (ID=1)")
status, mosque = call("/api/mosques/1")
if status == 200 and "name" in mosque:
    ok(f"Mosque ID=1 found: '{mosque['name']}' in {mosque['city']}")
    info(f"Prayer Timings: Fajr={mosque['fajr']}, Asr={mosque['asr']}, Isha={mosque['isha']}")
else:
    fail(f"Failed ({status}): {mosque}")

# ── 4. Search Mosques ────────────────────────────────────
section("4. SEARCH — Query: 'London'")
status, results = call("/api/mosques?search=London")
if status == 200:
    ok(f"Search returned {len(results)} result(s)")
    for m in results:
        print(f"     -> {m['name']} ({m['city']})")
else:
    fail(f"Search failed ({status}): {results}")

# ── 5. Admin Login ───────────────────────────────────────
section("5. ADMIN LOGIN — faisal_admin / faisal123")
status, login_data = call("/api/admin/login", "POST", {"username": "faisal_admin", "password": "faisal123"})
if status == 200 and login_data.get("success"):
    ok(f"Login successful! Token received.")
    token = login_data["token"]
    info(f"Mosque: {login_data['mosque']['name']}")
else:
    fail(f"Login failed ({status}): {login_data}")
    token = None

# ── 6. Protected Route — Get My Mosque ──────────────────
if token:
    section("6. PROTECTED ROUTE — /api/admin/my-mosque")
    req = urllib.request.Request(
        BASE + "/api/admin/my-mosque",
        headers={"Authorization": f"Bearer {token}"},
        method="GET"
    )
    try:
        with urllib.request.urlopen(req) as r:
            data = json.loads(r.read())
        ok(f"Protected route accessible: {data['name']}")
        info(f"Timings - Fajr:{data['fajr']} | Jummah:{data['jummah']}")
    except Exception as e:
        fail(f"Protected route failed: {e}")

# ── 7. Update Timings (DB Write) ─────────────────────────
if token:
    section("7. DATABASE WRITE — Update Prayer Timings")
    new_timings = {
        "fajr": "04:35", "dhuhr": "13:25", "asr": "17:10",
        "maghrib": "19:05", "isha": "20:50", "jummah": "13:30"
    }
    req = urllib.request.Request(
        BASE + "/api/admin/my-mosque/update",
        data=json.dumps(new_timings).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
        method="PUT"
    )
    try:
        with urllib.request.urlopen(req) as r:
            data = json.loads(r.read())
        if data.get("success"):
            ok("Timings updated in DB successfully!")
            info(f"New Fajr: {data['mosque']['fajr']} | New Isha: {data['mosque']['isha']}")
        else:
            fail(f"Update failed: {data}")
    except Exception as e:
        fail(f"Update request failed: {e}")

# ── 8. Bad Login (Error Handling) ────────────────────────
section("8. ERROR HANDLING — Wrong Password")
status, bad_login = call("/api/admin/login", "POST", {"username": "faisal_admin", "password": "wrongpass"})
if status == 401:
    ok(f"Correctly rejected bad login with 401: {bad_login.get('error')}")
else:
    fail(f"Unexpected response ({status}): {bad_login}")

# ── 9. Analytics ─────────────────────────────────────────
section("9. ANALYTICS ENDPOINT")
status, analytics = call("/api/analytics")
if status == 200:
    ok(f"Analytics OK - {analytics.get('total_mosques')} mosques, {analytics.get('cities_represented')} cities")
    avg = analytics.get("average_timings", {})
    if avg:
        info(f"Average Fajr across all mosques: {avg.get('fajr', 'N/A')}")
        info(f"Average Isha across all mosques: {avg.get('isha', 'N/A')}")
else:
    fail(f"Analytics failed ({status}): {analytics}")

# ── Summary ──────────────────────────────────────────────
section("DONE — All checks complete")
print()
