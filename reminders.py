"""Decides which reminders are due and creates them.

How timing works: you pick reminder points (for example 14, 7, 3, 1 days before, and on the day).
Each date gets at most one reminder per point. If the app wasn't running on the exact day, the
reminder for the most recent point is sent the next time it runs, so nothing is silently missed.
Every reminder has a unique key, so running the check again never creates duplicates.
"""
import threading
import time
from datetime import date

import notifications_db as notes
from database import SUBMITTED_STATUSES, list_scholarships_full
from requirements_db import list_open_with_dates
from settings_db import get_setting

CHECK_EVERY_MINUTES = 30


def _days_until(text, today):
    try:
        return (date.fromisoformat(text) - today).days
    except (TypeError, ValueError):
        return None


def _bucket(days, offsets):
    """The reminder point this date falls in, or None. 5 days left with points [14, 7, 3] -> 7."""
    if days is None or days < 0:
        return None
    later = [o for o in offsets if o >= days]
    return min(later) if later else None


def _when(days):
    if days == 0:
        return "today"
    if days == 1:
        return "tomorrow"
    return f"in {days} days"


def due_reminders(today=None):
    """Every reminder that should exist right now: a list of dicts with a unique key."""
    today = today or date.today()
    settings = get_setting("reminders")
    offsets, on = settings["offsets"], settings["types"]
    out = []

    def add(key, kind, title, body, scholarship_id, due):
        out.append({"key": key, "kind": kind, "title": title, "body": body, "scholarship_id": scholarship_id, "due_date": due})

    scholarships = list_scholarships_full()
    by_id = {s["id"]: s for s in scholarships}

    for s in scholarships:
        open_app = s["status"] not in SUBMITTED_STATUSES
        days = _days_until(s["deadline"], today)

        if on["deadlines"] and open_app:
            point = _bucket(days, offsets)
            if point is not None:
                add(f"deadline:{s['id']}:{s['deadline']}:{point}", "deadline",
                    f"{s['name']} is due {_when(days)}",
                    "Deadline reminder. Mark it Submitted once you've sent it.", s["id"], s["deadline"])

        if on["submission"] and open_app:
            if s["req_total"] and s["req_done"] == s["req_total"] and days is not None and days >= 0:
                add(f"ready:{s['id']}:{s['deadline']}", "submission",
                    f"Everything for {s['name']} is checked off",
                    f"Submit it before the deadline ({_when(days)}), then mark it Submitted.", s["id"], s["deadline"])
            if days is not None and -3 <= days < 0:
                add(f"missed:{s['id']}:{s['deadline']}", "submission",
                    f"Did you submit {s['name']}?",
                    "The deadline has passed. Update its status so your tracker stays accurate.", s["id"], s["deadline"])

        if on["announcements"] and s["status"] == "Submitted" and s.get("winner_date"):
            w_days = _days_until(s["winner_date"], today)
            point = _bucket(w_days, offsets)
            if point is not None:
                add(f"winner:{s['id']}:{s['winner_date']}:{point}", "announcement",
                    f"Winners for {s['name']} are announced {_when(w_days)}",
                    "Check your email and the official page.", s["id"], s["winner_date"])

        if on["follow_ups"] and s.get("follow_up_date"):
            f_days = _days_until(s["follow_up_date"], today)
            point = _bucket(f_days, offsets)
            if point is not None:
                add(f"follow:{s['id']}:{s['follow_up_date']}:{point}", "follow_up",
                    f"Follow up on {s['name']} {_when(f_days)}",
                    "You set this follow-up date in the scholarship's details.", s["id"], s["follow_up_date"])

    for r in list_open_with_dates():
        s = by_id.get(r["scholarship_id"])
        if s is None or s["status"] in SUBMITTED_STATUSES:
            continue
        r_days = _days_until(r["due_date"], today)
        point = _bucket(r_days, offsets)
        if point is None:
            continue

        if r["category"] == "Recommendation letter":
            if on["recommendations"]:
                add(f"rec:{r['id']}:{r['due_date']}:{point}", "recommendation",
                    f"Check on your recommendation letter for {s['name']}",
                    f"\"{r['title']}\" is due {_when(r_days)}. A friendly reminder to your recommender helps.",
                    s["id"], r["due_date"])
        elif r["category"] in ("Essay", "Personal statement"):
            if on["essays"]:
                add(f"essay:{r['id']}:{r['due_date']}:{point}", "essay",
                    f"Finish your essay for {s['name']}",
                    f"\"{r['title']}\" is due {_when(r_days)}.", s["id"], r["due_date"])
        elif on["requirements"]:
            add(f"req:{r['id']}:{r['due_date']}:{point}", "requirement",
                f"{r['title']} for {s['name']} is due {_when(r_days)}",
                "Check it off in the scholarship's checklist when it's done.", s["id"], r["due_date"])

    return out


def run_check(today=None):
    """Create any reminders that are due and push them if push is on. Returns how many were new."""
    from achievements import check_achievements  # imported here to avoid a circular import
    from push import send

    settings = get_setting("reminders")
    created = []

    if settings["channels"]["in_app"] or settings["channels"]["push"]:
        for r in due_reminders(today):
            new_id = notes.add(r["key"], r["kind"], r["title"], r["body"], r["scholarship_id"], r["due_date"])
            if new_id:
                created.append((new_id, r))

    created += check_achievements()

    if settings["channels"]["push"]:
        for new_id, r in created:
            url = f"/?scholarship={r['scholarship_id']}" if r.get("scholarship_id") else "/"
            send(r["title"], r["body"], url, notification_id=new_id)

    # If in-app is off, the reminders above were only kept to remember what was already pushed
    if not settings["channels"]["in_app"]:
        for new_id, _ in created:
            notes.mark_read(new_id)

    return len(created)


_started = False


def start_scheduler():
    """Check for reminders now and every 30 minutes while the server runs."""
    global _started
    if _started:
        return
    _started = True

    def loop():
        while True:
            try:
                run_check()
            except Exception as error:  # never let a reminder problem stop the server
                print(f"Reminder check failed: {error}")
            time.sleep(CHECK_EVERY_MINUTES * 60)

    threading.Thread(target=loop, daemon=True, name="reminders").start()
