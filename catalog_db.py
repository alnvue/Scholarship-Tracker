"""The Scholarship Database: listings you can browse and save to your tracker.

Listings are only ever added by a person (with a source or official link). Nothing is made up,
and a listing is only marked as checked when someone confirms it on the official page.
"""
import sqlite3
from datetime import date, datetime

from database import DB_FILE, connect

FIELDS = [
    "name", "sponsor", "amount", "award_type", "description", "eligibility", "majors",
    "location", "education_level", "min_gpa", "citizenship", "open_date", "deadline",
    "winner_date", "required_documents", "url", "source",
]


def _now():
    return datetime.now().isoformat(timespec="seconds")


def create_catalog_table():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS catalog (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            sponsor TEXT DEFAULT '',
            amount REAL,
            award_type TEXT DEFAULT '',
            description TEXT DEFAULT '',
            eligibility TEXT DEFAULT '',
            majors TEXT DEFAULT '',
            location TEXT DEFAULT '',
            education_level TEXT DEFAULT '',
            min_gpa REAL,
            citizenship TEXT DEFAULT '',
            open_date TEXT DEFAULT '',
            deadline TEXT DEFAULT '',
            winner_date TEXT DEFAULT '',
            required_documents TEXT DEFAULT '',
            url TEXT DEFAULT '',
            source TEXT DEFAULT '',
            verified_at TEXT,
            researched INTEGER DEFAULT 0,
            created_at TEXT,
            updated_at TEXT
        )
    """)
    conn.commit()
    conn.close()


def list_all():
    """Every listing, plus whether (and as which id) it is already in the tracker."""
    conn = connect()
    rows = conn.execute("""
        SELECT c.*, (SELECT MIN(s.id) FROM scholarships s WHERE s.catalog_id = c.id) AS tracker_id
        FROM catalog c ORDER BY c.deadline
    """).fetchall()
    conn.close()
    return [_shape(r) for r in rows]


def get(listing_id):
    conn = connect()
    row = conn.execute("""
        SELECT c.*, (SELECT MIN(s.id) FROM scholarships s WHERE s.catalog_id = c.id) AS tracker_id
        FROM catalog c WHERE c.id = ?
    """, (listing_id,)).fetchone()
    conn.close()
    return _shape(row) if row else None


def _shape(row):
    item = dict(row)
    item["researched"] = bool(item["researched"])
    item["verified"] = bool(item["verified_at"])
    return item


def find_duplicate(values, exclude_id=None):
    """A listing with the same name and sponsor, or the same official link."""
    conn = connect()
    row = conn.execute(
        """
        SELECT id, name FROM catalog
        WHERE id != ? AND (
            (LOWER(TRIM(name)) = LOWER(TRIM(?)) AND LOWER(TRIM(sponsor)) = LOWER(TRIM(?)))
            OR (? != '' AND LOWER(TRIM(url)) = LOWER(TRIM(?)))
        )
        """,
        (exclude_id or -1, values["name"], values.get("sponsor", ""), values.get("url", ""), values.get("url", "")),
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def add(values, verified=False):
    data = {k: values.get(k) for k in FIELDS}
    data["created_at"] = data["updated_at"] = _now()
    data["verified_at"] = date.today().isoformat() if verified else None

    columns = ", ".join(data)
    placeholders = ", ".join("?" for _ in data)
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.execute(f"INSERT INTO catalog ({columns}) VALUES ({placeholders})", list(data.values()))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


def update(listing_id, values, verified=None):
    data = {k: values.get(k) for k in FIELDS}
    data["updated_at"] = _now()
    if verified is True:
        data["verified_at"] = date.today().isoformat()
    elif verified is False:
        data["verified_at"] = None

    assignments = ", ".join(f"{k} = ?" for k in data)
    conn = sqlite3.connect(DB_FILE)
    conn.execute(f"UPDATE catalog SET {assignments} WHERE id = ?", [*data.values(), listing_id])
    conn.commit()
    conn.close()


def set_researched(listing_id, researched):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("UPDATE catalog SET researched = ? WHERE id = ?", (1 if researched else 0, listing_id))
    conn.commit()
    conn.close()


def delete(listing_id):
    conn = sqlite3.connect(DB_FILE)
    # Tracker copies stay, they just stop pointing at the deleted listing
    conn.execute("UPDATE scholarships SET catalog_id = NULL WHERE catalog_id = ?", (listing_id,))
    conn.execute("DELETE FROM catalog WHERE id = ?", (listing_id,))
    conn.commit()
    conn.close()
