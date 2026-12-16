"""Automated checks for the Flask backend.

Run from the Scholarship-Tracker folder:   python tests/test_backend.py
It uses a brand-new temporary database and folders, so your real data is never touched.
"""
import io
import os
import shutil
import sqlite3
import sys
import tempfile
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = tempfile.mkdtemp(prefix="scholarship-tests-")
sys.path.insert(0, ROOT)
os.chdir(WORK)  # the database file is created in the current folder, so this keeps it separate

import app as app_module  # noqa: E402  (must come after changing folders)
import push  # noqa: E402
import requirements_routes  # noqa: E402
from reminders import due_reminders, run_check  # noqa: E402

requirements_routes.UPLOAD_DIR = os.path.join(WORK, "uploads")
push.SECRETS_DIR = os.path.join(WORK, "secrets")
push.PRIVATE_KEY_FILE = os.path.join(push.SECRETS_DIR, "vapid_private.pem")
push.PUBLIC_KEY_FILE = os.path.join(push.SECRETS_DIR, "vapid_public.txt")

client = app_module.app.test_client()
results = {"pass": 0, "fail": 0}


def check(condition, message):
    results["pass" if condition else "fail"] += 1
    print(("PASS  " if condition else "FAIL  ") + message)


def day(offset):
    return (date.today() + timedelta(days=offset)).isoformat()


def new_scholarship(**fields):
    data = {"name": "Test", "amount": 1000, "deadline": day(30), "requirements": "", **fields}
    response = client.post("/api/scholarships", json=data)
    assert response.status_code == 201, response.get_json()
    return response.get_json()["id"]


# ---------------- Essays ----------------
numbers = {"position": "bottom-center", "format": "page-of", "first": False, "prefix": "Vue"}
essay = {"title": "Draft", "themes": ["Leadership"], "content": "Hi", "html": '<p>Hi<sup data-footnote="A note"></sup></p>'}
saved = client.post("/api/essays", json={**essay, "page_numbers": numbers}).get_json()
check(saved["page_numbers"] == numbers and "A note" in saved["html"], "essays keep their page numbers and footnotes")
saved = client.put(f"/api/essays/{saved['id']}", json=essay).get_json()
check(saved["page_numbers"] == numbers, "saving without page numbers leaves the setting alone")
saved = client.put(f"/api/essays/{saved['id']}", json={**essay, "page_numbers": None}).get_json()
check(saved["page_numbers"] is None, "page numbers can be turned off")
saved = client.put(f"/api/essays/{saved['id']}", json={**essay, "page_numbers": {"position": "sideways"}}).get_json()
check(saved["page_numbers"] is None, "unknown page number settings are ignored")

# ---------------- Scholarships, statuses, validation ----------------
sid = new_scholarship(name="Alpha Award", provider="Alpha Org", amount="2,500", deadline=day(5))
check(client.get(f"/api/scholarships/{sid}").get_json()["status"] == "Researched", "new scholarships start as Researched")
check(client.post("/api/scholarships", json={"name": "alpha award", "provider": "ALPHA ORG", "amount": 1, "deadline": day(5)}).status_code == 409,
      "duplicate name + sponsor is blocked")
check(client.post("/api/scholarships", json={"name": "X", "amount": 1, "deadline": day(5), "link": "javascript:alert(1)"}).status_code == 400,
      "unsafe links are rejected")
check(client.put(f"/api/scholarships/{sid}/status", json={"status": "Bogus"}).status_code == 400, "unknown status is rejected")
for status in ["In Progress", "Submitted"]:
    client.put(f"/api/scholarships/{sid}/status", json={"status": status})
history = [h["status"] for h in client.get(f"/api/scholarships/{sid}").get_json()["history"]]
check(history == ["Researched", "In Progress", "Submitted"], "status history is recorded")

# ---------------- Checklist and attachments ----------------
items = client.post(f"/api/scholarships/{sid}/requirements", json={"title": "Two recommendation letters"}).get_json()
check(items[0]["category"] == "Recommendation letter", "checklist type is guessed from the name")
item_id = items[0]["id"]
r = client.post(f"/api/requirements/{item_id}/attachment", data={"file": (io.BytesIO(b"%PDF test"), "letter.pdf")},
                content_type="multipart/form-data")
check(r.status_code == 200, "PDF attachment uploads")
r = client.post(f"/api/requirements/{item_id}/attachment", data={"file": (io.BytesIO(b"<html>"), "x.html")},
                content_type="multipart/form-data")
check(r.status_code == 400, "HTML attachments are refused")

# ---------------- Reminders ----------------
rid = new_scholarship(name="Reminder Test", deadline=day(5))
client.post(f"/api/scholarships/{rid}/requirements", json={"title": "Personal essay", "category": "Essay", "due_date": day(3)})
client.post(f"/api/scholarships/{rid}/requirements", json={"title": "Letter from coach", "category": "Recommendation letter", "due_date": day(1)})
client.post(f"/api/scholarships/{rid}/requirements", json={"title": "Transcript", "category": "Transcript", "due_date": day(0)})
kinds = sorted({r["kind"] for r in due_reminders() if r["scholarship_id"] == rid})
check(kinds == ["deadline", "essay", "recommendation", "requirement"], f"reminders cover deadlines, essays, letters, requirements ({kinds})")
check(not any(r["scholarship_id"] == sid and r["kind"] == "deadline" for r in due_reminders()), "no deadline reminders for submitted applications")

first = run_check()
second = run_check()
check(first > 0 and second == 0, f"running the check twice creates no duplicates ({first} then {second})")
listing = client.get("/api/notifications").get_json()
check(listing["unread"] >= first, "new reminders show as unread")
client.post("/api/notifications/read-all")
check(client.get("/api/notifications").get_json()["unread"] == 0, "mark all as read works")

r = client.put("/api/settings/reminders", json={"offsets": [30, 7], "types": {"essays": False}})
check(r.status_code == 200 and r.get_json()["settings"]["offsets"] == [30, 7], "reminder timing can be changed")
check(not any(x["kind"] == "essay" for x in due_reminders()), "turning a reminder type off stops it")
check(client.put("/api/settings/reminders", json={"offsets": [5]}).status_code == 400, "only the listed timing choices are allowed")
client.put("/api/settings/reminders", json={"offsets": [14, 7, 3, 1, 0], "types": {"essays": True}})

# Catch-up: 5 days left with points [14, 7, 3] falls in the 7-day point
from reminders import _bucket  # noqa: E402
check(_bucket(5, [14, 7, 3]) == 7 and _bucket(20, [14, 7]) is None and _bucket(0, [0]) == 0, "missed reminder points are caught up")

# ---------------- Push ----------------
status = client.get("/api/push/status").get_json()
check("available" in status and (status["available"] or "pip install pywebpush" in status["reason"]), "push status explains what it needs")
check(client.post("/api/push/subscribe", json={"subscription": {"endpoint": "http://not-https"}}).status_code == 400,
      "invalid push subscriptions are refused")
r = client.post("/api/push/test")
check(r.status_code == 400 and r.get_json()["error"], "test push reports honestly when nothing can be sent")

# ---------------- Achievements ----------------
ach = client.get("/api/achievements").get_json()
earned = {a["key"] for a in ach["items"] if a["earned"]}
check({"first_added", "application_submitted"} <= earned, "achievements are earned from real data")

# A long essay earns a badge. Creating its notification must not lock the database.
run_check()
long_essay = client.post("/api/essays", json={"title": "Long", "content": "word " * 300, "html": ""}).get_json()
r = client.post("/api/reminders/check")
check(r.status_code == 200 and r.get_json()["created"] >= 1, "a long essay earns its badge without an error")
check(any("Essay drafted" in n["title"] for n in client.get("/api/notifications").get_json()["items"]), "the badge is announced")
check(client.post("/api/reminders/check").get_json()["created"] == 0, "the badge is only announced once")
r = client.put(f"/api/essays/{long_essay['id']}", json={"title": "Long", "content": "still saves", "html": ""})
check(r.status_code == 200, "saving still works after earning a badge")
holder = sqlite3.connect("scholarships.db")
holder.execute("BEGIN IMMEDIATE")
r = client.post("/api/scholarships", json={"name": "Busy", "amount": 1, "deadline": day(9)})
check(r.status_code == 503 and "busy" in r.get_json()["error"], "a locked database gives a clear message")
holder.close()
client.put("/api/settings/preferences", json={"achievements": False})
check(client.get("/api/achievements").get_json()["enabled"] is False, "achievements can be turned off")
client.put("/api/settings/preferences", json={"achievements": True})

# ---------------- Analytics and report ----------------
client.put(f"/api/scholarships/{sid}/status", json={"status": "Awarded"})
totals = client.get("/api/analytics").get_json()["totals"]
check(totals["awarded"] == 1 and totals["secured_funding"] == 2500 and totals["award_rate"] == 100, "analytics totals are correct")
csv_text = client.get("/api/reports/scholarships.csv").get_data(as_text=True)
check("Alpha Award" in csv_text and "Reminder Test" in csv_text, "CSV report includes every scholarship")
new_scholarship(name="=HYPERLINK(evil)", deadline=day(9))
check("'=HYPERLINK" in client.get("/api/reports/scholarships.csv").get_data(as_text=True), "CSV report blocks spreadsheet formulas")

# ---------------- Research Hub ----------------
hub = client.get("/api/resources").get_json()
check(len(hub["items"]) >= 10 and all(i["url"].startswith("https://") for i in hub["items"]), "Research Hub has official https links")
builtin = hub["items"][0]
client.put(f"/api/resources/{builtin['id']}", json={"notes": "Check monthly", "url": "https://evil.example"})
after = next(i for i in client.get("/api/resources").get_json()["items"] if i["id"] == builtin["id"])
check(after["notes"] == "Check monthly" and after["url"] == builtin["url"], "built-in links can't be changed, notes can")
check(client.delete(f"/api/resources/{builtin['id']}").status_code == 400, "built-in resources can't be deleted")

# ---------------- Profile, shop, and privacy ----------------
import private_data  # noqa: E402
import shop_db  # noqa: E402

private_data.SECRETS_DIR = os.path.join(WORK, "secrets")
private_data.KEY_FILE = os.path.join(WORK, "secrets", "profile.key")

p = client.put("/api/profile", json={"name": "Sam", "school": "State U", "about": "Hi", "major": ""}).get_json()
check(p["name"] == "Sam" and p["major"] == "" and "email" not in p, "the profile saves and never includes private details")
mine = {"birth_date": "2005-12-25", "email": "sam@example.com", "phone": "(555) 010-9999"}
check(client.put("/api/profile/private", json=mine).status_code == 200, "private details save")
check(client.get("/api/profile/private").get_json() == mine, "private details can be read back")
with open("scholarships.db", "rb") as f:
    raw = f.read()
check(b"sam@example.com" not in raw and b"010-9999" not in raw, "private details are encrypted in the database file")
for bad in ({"email": "nope"}, {"phone": "123"}, {"birth_date": "2005-02-30"}, {"birth_date": "2999-01-01"}):
    check(client.put("/api/profile/private", json=bad).status_code == 400, f"bad private details are refused ({list(bad)[0]})")
evil = {"Origin": "https://evil.example"}
check(client.get("/api/profile/private", headers=evil).status_code == 403, "other websites can't read the profile")
check(client.get("/api/scholarships", headers=evil).status_code == 403, "other websites can't read the tracker")
check(client.get("/api/scholarships", headers={"Origin": "null"}).status_code == 403, "hidden origins are refused")
check(client.get("/api/scholarships", headers={"Host": "evil.example:5000"}).status_code == 403, "other host names are refused")
check(client.get("/api/scholarships", headers={"Origin": "http://localhost:5173"}).status_code == 200, "the app itself is allowed")
clipper = {"Origin": "chrome-extension://abcdef"}
check(client.get("/api/statuses", headers=clipper).status_code == 200, "the clipper still works")
check(client.get("/api/profile/private", headers=clipper).status_code == 403, "extensions can't read the profile")

png = b"\x89PNG\r\n\x1a\n" + b"0" * 50
r = client.post("/api/profile/photo", data={"photo": (io.BytesIO(png), "me.png")})
check(r.status_code == 200 and client.get("/api/profile/photo").data == png, "a profile picture can be added")
r = client.post("/api/profile/photo", data={"photo": (io.BytesIO(b"<script>"), "me.png")})
check(r.status_code == 400, "files that aren't pictures are refused")
client.post("/api/profile/photo", data={"photo": (io.BytesIO(png), "new.png")})
check(sum(n.endswith(".png") for n in os.listdir("uploads")) == 1, "the old picture is removed")

run_check()
wallet = client.get("/api/shop").get_json()
check(wallet["coins"] == wallet["earned"] == client.get("/api/achievements").get_json()["points"], "coins match achievement points")
check(client.put("/api/profile/look", json={"border": "bubbles"}).status_code == 400, "you can't wear what you don't own")
after = client.post("/api/shop/buy", json={"item": "bubbles"}).get_json()
check(after["coins"] == wallet["coins"] - 10, "buying spends coins")
check(client.post("/api/shop/buy", json={"item": "bubbles"}).status_code == 400, "nothing is sold twice")
check(client.put("/api/profile/look", json={"border": "bubbles"}).get_json()["border"] == "bubbles", "owned items can be worn")
check(client.put("/api/profile/look", json={"banner": "bubbles"}).status_code == 400, "a border can't be worn as a banner")
shop_db.ITEMS["pricey"] = ("banner", "Pricey", 99999)
check("more coins" in client.post("/api/shop/buy", json={"item": "pricey"}).get_json()["error"], "you can't overspend")
check(client.post("/api/scholarships", json={"name": "After", "amount": 1, "deadline": day(9)}).status_code == 201, "failed purchases don't lock the database")
del shop_db.ITEMS["pricey"]
from achievements import BADGES  # noqa: E402
check(sum(b[2] for b in BADGES.values()) >= sum(i[2] for i in shop_db.ITEMS.values()), "everything in the shop can eventually be bought")

# ---------------- Calendar ----------------
ics = client.get("/api/calendar/feed.ics")
body = ics.get_data(as_text=True)
check(ics.status_code == 200 and "REFRESH-INTERVAL" in body and "Content-Disposition" not in ics.headers, "subscription feed works")
check("Due: Personal essay" in body, "calendar includes requirement due dates")

print(f"\n{results['pass']} passed, {results['fail']} failed")
os.chdir(ROOT)
shutil.rmtree(WORK, ignore_errors=True)
sys.exit(1 if results["fail"] else 0)
