"""Optional achievements. Each is worked out from your real data, never handed out for nothing.
Turn them off in Settings; nothing is tracked while they're off."""
import sqlite3
from datetime import date, datetime

import notifications_db as notes
from database import DB_FILE, SUBMITTED_STATUSES, list_scholarships_full
from profile_db import get_profile
from settings_db import get_setting

STREAK_TARGET = 3

# key: (title, description, points, target)
BADGES = {
    "first_added": ("First scholarship added", "Added a scholarship to your tracker.", 10, 1),
    "essay_drafted": ("Essay drafted", "Wrote an essay of 250 words or more in the Materials Library.", 15, 1),
    "requirements_completed": ("Requirements completed", "Checked off every item on a scholarship's checklist.", 15, 1),
    "application_submitted": ("Application submitted", "Submitted your first application.", 20, 1),
    "five_researched": ("Five scholarships researched", "Researched five scholarships.", 15, 5),
    "ten_submitted": ("Ten applications submitted", "Submitted ten applications.", 40, 10),
    "first_awarded": ("First scholarship awarded", "Won a scholarship. Congratulations!", 50, 1),
    "profile_ready": ("Nice to meet you", "Added your name, school, and a few words about yourself.", 10, 1),
    "photo_added": ("Picture perfect", "Added a profile picture.", 10, 1),
    "first_checklist": ("Getting organized", "Started a checklist for a scholarship.", 10, 1),
    "ten_items": ("Checking things off", "Finished ten checklist items.", 15, 10),
    "early_bird": ("Early bird", "Submitted an application a week or more before its deadline.", 20, 1),
    "three_essays": ("Wordsmith", "Wrote three essays of 250 words or more.", 25, 3),
    "ten_researched": ("Scholarship scout", "Researched ten scholarships.", 25, 10),
    "five_submitted": ("On a roll", "Submitted five applications.", 30, 5),
    "twenty_five_researched": ("Super scout", "Researched 25 scholarships.", 50, 25),
    "three_awarded": ("Hat trick", "Won three scholarships.", 75, 3),
    "won_5000": ("Big winner", "Won $5,000 or more in total.", 75, 5000),
    "deadline_streak": ("Deadline streak", f"Submitted {STREAK_TARGET} applications in a row on or before the deadline.", 30, STREAK_TARGET),
}


def create_achievements_table():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("CREATE TABLE IF NOT EXISTS achievements (key TEXT PRIMARY KEY, earned_at TEXT NOT NULL)")
    conn.commit()
    conn.close()


def _days_early(scholarship):
    try:
        return (date.fromisoformat(scholarship["deadline"]) - date.fromisoformat(scholarship["submitted_date"])).days
    except (TypeError, ValueError):
        return 0


def _progress():
    """How far along each achievement is, from the actual data."""
    tracker = list_scholarships_full()
    conn = sqlite3.connect(DB_FILE)
    essays = [row[0] or "" for row in conn.execute("SELECT content FROM essays")]
    researched_listings = conn.execute(
        "SELECT COUNT(*) FROM catalog c WHERE c.researched = 1 "
        "AND NOT EXISTS (SELECT 1 FROM scholarships s WHERE s.catalog_id = c.id)"
    ).fetchone()[0]
    conn.close()

    submitted = [s for s in tracker if s["status"] in SUBMITTED_STATUSES]

    # Longest run of on-time submissions, in the order they were submitted
    streak = best = 0
    for s in sorted((s for s in submitted if s.get("submitted_date")), key=lambda s: s["submitted_date"]):
        if s["deadline"] and s["submitted_date"] <= s["deadline"]:
            streak += 1
            best = max(best, streak)
        else:
            streak = 0

    profile = get_profile()
    long_essays = sum(1 for text in essays if len(text.split()) >= 250)
    awarded = [s for s in tracker if s["status"] == "Awarded"]
    researched = len(tracker) + researched_listings

    return {
        "profile_ready": 1 if profile["name"] and profile["school"] and profile["about"] else 0,
        "photo_added": 1 if profile["photo"] else 0,
        "first_checklist": 1 if any(s["req_total"] for s in tracker) else 0,
        "ten_items": sum(s["req_done"] for s in tracker),
        "early_bird": 1 if any(_days_early(s) >= 7 for s in submitted) else 0,
        "three_essays": long_essays,
        "ten_researched": researched,
        "five_submitted": len(submitted),
        "twenty_five_researched": researched,
        "three_awarded": len(awarded),
        "won_5000": int(sum(s["award_amount"] or s["amount"] or 0 for s in awarded)),
        "first_added": len(tracker),
        "essay_drafted": 1 if long_essays else 0,
        "requirements_completed": 1 if any(s["req_total"] and s["req_done"] == s["req_total"] for s in tracker) else 0,
        "application_submitted": len(submitted),
        "five_researched": researched,
        "ten_submitted": len(submitted),
        "first_awarded": len(awarded),
        "deadline_streak": best,
    }


def _earned():
    conn = sqlite3.connect(DB_FILE)
    rows = dict(conn.execute("SELECT key, earned_at FROM achievements").fetchall())
    conn.close()
    return rows


def check_achievements():
    """Record newly earned achievements. Returns [(notification_id, reminder-like dict)] for new ones."""
    if not get_setting("preferences")["achievements"]:
        return []

    progress = _progress()
    earned = _earned()
    first_run = not earned
    now = datetime.now().isoformat(timespec="seconds")
    created = []
    new_keys = [key for key, badge in BADGES.items() if key not in earned and progress[key] >= badge[3]]
    if not new_keys:
        return []

    # Notifications are written first, through their own connection. Doing it in the middle of the
    # write below would leave two connections waiting on each other and lock the whole database.
    # The very first time this runs, existing progress is recorded quietly instead of sending a pile of messages.
    if not first_run:
        for key in new_keys:
            title, description = BADGES[key][:2]
            new_id = notes.add(f"achievement:{key}", "achievement", f"Achievement unlocked: {title}", description)
            if new_id:
                created.append((new_id, {"title": f"Achievement unlocked: {title}", "body": description}))

    conn = sqlite3.connect(DB_FILE)
    try:
        conn.executemany("INSERT OR IGNORE INTO achievements (key, earned_at) VALUES (?, ?)", [(key, now) for key in new_keys])
        conn.commit()
    finally:
        conn.close()
    return created


def list_achievements():
    enabled = get_setting("preferences")["achievements"]
    progress = _progress() if enabled else {}
    earned = _earned()
    items = []
    for key, (title, description, points, target) in BADGES.items():
        items.append({
            "key": key,
            "title": title,
            "description": description,
            "points": points,
            "earned": key in earned,
            "earned_at": earned.get(key),
            "progress": min(progress.get(key, 0), target),
            "target": target,
        })
    return {
        "enabled": enabled,
        "points": sum(i["points"] for i in items if i["earned"]),
        "total_points": sum(i["points"] for i in items),
        "items": items,
    }
