import sqlite3
from datetime import datetime

COLUMNS = "id, title, themes, content, updated_at, content_html"


def _connect():
    return sqlite3.connect("scholarships.db")


def _now():
    return datetime.now().isoformat(timespec="seconds")


def create_essay_table():
    conn = _connect()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS essays (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            themes TEXT DEFAULT '',
            content TEXT DEFAULT '',
            updated_at TEXT,
            content_html TEXT DEFAULT ''
        )
    """)

    try:
        conn.execute("ALTER TABLE essays ADD COLUMN content_html TEXT DEFAULT ''")
    except sqlite3.OperationalError:
        pass  # column already exists

    conn.commit()
    conn.close()


def get_essays():
    conn = _connect()
    rows = conn.execute(f"SELECT {COLUMNS} FROM essays ORDER BY updated_at DESC").fetchall()
    conn.close()
    return rows


def get_essay(essay_id):
    conn = _connect()
    row = conn.execute(f"SELECT {COLUMNS} FROM essays WHERE id = ?", (essay_id,)).fetchone()
    conn.close()
    return row


def add_essay(title, themes, content, html):
    conn = _connect()
    cursor = conn.execute(
        "INSERT INTO essays (title, themes, content, content_html, updated_at) VALUES (?, ?, ?, ?, ?)",
        (title, themes, content, html, _now()),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


def update_essay(essay_id, title, themes, content, html):
    conn = _connect()
    conn.execute(
        "UPDATE essays SET title = ?, themes = ?, content = ?, content_html = ?, updated_at = ? WHERE id = ?",
        (title, themes, content, html, _now(), essay_id),
    )
    conn.commit()
    conn.close()


def delete_essay(essay_id):
    conn = _connect()
    conn.execute("DELETE FROM essays WHERE id = ?", (essay_id,))
    conn.commit()
    conn.close()