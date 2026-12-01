"""App-wide preferences, stored as small JSON values (one row per setting)."""
import json
import sqlite3

from database import DB_FILE

# Days before a date to remind you. 0 means "on the day".
OFFSET_CHOICES = [30, 14, 7, 3, 1, 0]

REMINDER_TYPES = {
    "deadlines": "Upcoming scholarship deadlines",
    "requirements": "Incomplete requirements",
    "recommendations": "Recommendation letter follow-ups",
    "essays": "Essay completion",
    "submission": "Application submission",
    "announcements": "Award announcements",
    "follow_ups": "Your follow-up dates",
}

DEFAULTS = {
    "reminders": {
        "offsets": [14, 7, 3, 1, 0],
        "types": {key: True for key in REMINDER_TYPES},
        "channels": {"in_app": True, "push": False},
    },
    "preferences": {"achievements": True},
}


def create_settings_table():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    conn.commit()
    conn.close()


def get_setting(key):
    """The saved value merged over the defaults, so new options always have a value."""
    conn = sqlite3.connect(DB_FILE)
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    conn.close()

    default = DEFAULTS.get(key, {})
    if row is None:
        return json.loads(json.dumps(default))
    try:
        saved = json.loads(row[0])
    except ValueError:
        return json.loads(json.dumps(default))
    return _merge(default, saved)


def _merge(default, saved):
    if not isinstance(default, dict) or not isinstance(saved, dict):
        return saved if type(saved) is type(default) else default
    out = {}
    for k, v in default.items():
        out[k] = _merge(v, saved[k]) if k in saved else v
    return out


def save_setting(key, value):
    conn = sqlite3.connect(DB_FILE)
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, json.dumps(value)),
    )
    conn.commit()
    conn.close()


def clean_reminder_settings(data):
    """Check reminder settings from the browser. Returns (value, error)."""
    if not isinstance(data, dict):
        return None, "Send the settings as JSON."
    current = get_setting("reminders")

    offsets = data.get("offsets", current["offsets"])
    if not isinstance(offsets, list) or any(o not in OFFSET_CHOICES for o in offsets):
        return None, f"Reminder timing must be chosen from: {OFFSET_CHOICES}."

    types = data.get("types", current["types"])
    if not isinstance(types, dict):
        return None, "Reminder types must be a list of on/off switches."

    channels = data.get("channels", current["channels"])
    if not isinstance(channels, dict):
        return None, "Channels must be on/off switches."

    return {
        "offsets": sorted(set(offsets), reverse=True),
        "types": {k: bool(types.get(k, True)) for k in REMINDER_TYPES},
        "channels": {"in_app": bool(channels.get("in_app", True)), "push": bool(channels.get("push", False))},
    }, None
