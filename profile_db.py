"""Your profile: one row, because this app runs on your own computer for one person."""
import sqlite3
from contextlib import closing
from datetime import datetime

from database import DB_FILE, connect

TEXT_FIELDS = {"name": 80, "about": 600, "school": 120, "major": 120}


def create_profile_table():
    with closing(sqlite3.connect(DB_FILE)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                name TEXT DEFAULT '',
                about TEXT DEFAULT '',
                school TEXT DEFAULT '',
                major TEXT DEFAULT '',
                private TEXT DEFAULT '',
                photo TEXT DEFAULT '',
                banner TEXT DEFAULT '',
                border TEXT DEFAULT '',
                updated_at TEXT
            )
        """)
        conn.execute("INSERT OR IGNORE INTO profile (id) VALUES (1)")
        conn.commit()


def get_profile():
    with closing(connect()) as conn:
        return dict(conn.execute("SELECT * FROM profile WHERE id = 1").fetchone())


def update_profile(values):
    allowed = {k: v for k, v in values.items() if k in (*TEXT_FIELDS, "private", "photo", "banner", "border")}
    allowed["updated_at"] = datetime.now().isoformat(timespec="seconds")
    assignments = ", ".join(f"{k} = ?" for k in allowed)
    with closing(sqlite3.connect(DB_FILE)) as conn:
        conn.execute(f"UPDATE profile SET {assignments} WHERE id = 1", list(allowed.values()))
        conn.commit()
