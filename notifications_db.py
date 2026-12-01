"""In-app notifications. Each one has a unique key, so the same reminder is never created twice."""
import sqlite3
from datetime import datetime

from database import DB_FILE, connect


def _now():
    return datetime.now().isoformat(timespec="seconds")


def create_notifications_table():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            key TEXT NOT NULL UNIQUE,
            kind TEXT NOT NULL,
            title TEXT NOT NULL,
            body TEXT DEFAULT '',
            scholarship_id INTEGER,
            due_date TEXT,
            created_at TEXT NOT NULL,
            read_at TEXT,
            pushed_at TEXT
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS push_subscriptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            endpoint TEXT NOT NULL UNIQUE,
            p256dh TEXT NOT NULL,
            auth TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()


def add(key, kind, title, body="", scholarship_id=None, due_date=None):
    """Create a notification unless one with this key already exists. Returns the new id, or None."""
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.execute(
        "INSERT OR IGNORE INTO notifications (key, kind, title, body, scholarship_id, due_date, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (key, kind, title, body, scholarship_id, due_date, _now()),
    )
    conn.commit()
    new_id = cursor.lastrowid if cursor.rowcount else None
    conn.close()
    return new_id


def exists(key):
    conn = sqlite3.connect(DB_FILE)
    found = conn.execute("SELECT 1 FROM notifications WHERE key = ?", (key,)).fetchone() is not None
    conn.close()
    return found


def list_recent(limit=50):
    conn = connect()
    rows = conn.execute(
        "SELECT id, kind, title, body, scholarship_id, due_date, created_at, read_at FROM notifications "
        "WHERE kind != 'dismissed' ORDER BY created_at DESC, id DESC LIMIT ?",
        (limit,),
    ).fetchall()
    unread = conn.execute("SELECT COUNT(*) FROM notifications WHERE read_at IS NULL AND kind != 'dismissed'").fetchone()[0]
    conn.close()
    return [dict(r) for r in rows], unread


def get(notification_id):
    conn = connect()
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (notification_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def mark_read(notification_id=None):
    conn = sqlite3.connect(DB_FILE)
    if notification_id is None:
        conn.execute("UPDATE notifications SET read_at = ? WHERE read_at IS NULL", (_now(),))
    else:
        conn.execute("UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?", (_now(), notification_id))
    conn.commit()
    conn.close()


def delete(notification_id):
    """Hide a notification. Its key stays reserved so the same reminder doesn't come back."""
    conn = sqlite3.connect(DB_FILE)
    conn.execute(
        "UPDATE notifications SET read_at = COALESCE(read_at, ?), kind = 'dismissed' WHERE id = ?",
        (_now(), notification_id),
    )
    conn.commit()
    conn.close()


def mark_pushed(notification_id):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("UPDATE notifications SET pushed_at = ? WHERE id = ?", (_now(), notification_id))
    conn.commit()
    conn.close()


# ---------------- Push subscriptions (one per browser) ----------------

def save_subscription(endpoint, p256dh, auth):
    conn = sqlite3.connect(DB_FILE)
    conn.execute(
        "INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?) "
        "ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth",
        (endpoint, p256dh, auth, _now()),
    )
    conn.commit()
    conn.close()


def remove_subscription(endpoint):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("DELETE FROM push_subscriptions WHERE endpoint = ?", (endpoint,))
    conn.commit()
    conn.close()


def list_subscriptions():
    conn = connect()
    rows = conn.execute("SELECT endpoint, p256dh, auth FROM push_subscriptions").fetchall()
    conn.close()
    return [dict(r) for r in rows]
