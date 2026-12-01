"""The requirements checklist for each scholarship."""
import re
from datetime import datetime

from database import connect

CATEGORIES = [
    "Personal statement", "Essay", "Resume", "Recommendation letter", "Transcript",
    "Financial aid information", "Application form", "Portfolio", "Supporting documents", "Other",
]

FIELDS = ["id", "scholarship_id", "title", "category", "done", "due_date", "notes",
          "attachment_name", "position", "created_at", "completed_at"]


def _now():
    return datetime.now().isoformat(timespec="seconds")


def _row(row):
    item = {key: row[key] for key in FIELDS}
    item["done"] = bool(item["done"])
    item["has_attachment"] = bool(row["attachment_file"])
    return item


def list_for(scholarship_id):
    conn = connect()
    rows = conn.execute(
        "SELECT * FROM requirements WHERE scholarship_id = ? ORDER BY position, id", (scholarship_id,)
    ).fetchall()
    conn.close()
    return [_row(r) for r in rows]


def list_open_with_dates():
    """Unfinished items that have a due date, with their scholarship's name (for the dashboard and calendar)."""
    conn = connect()
    rows = conn.execute("""
        SELECT r.*, s.name AS scholarship_name, s.status AS scholarship_status
        FROM requirements r JOIN scholarships s ON s.id = r.scholarship_id
        WHERE r.done = 0 AND r.due_date IS NOT NULL AND r.due_date != ''
        ORDER BY r.due_date
    """).fetchall()
    conn.close()
    out = []
    for r in rows:
        item = _row(r)
        item["scholarship_name"] = r["scholarship_name"]
        item["scholarship_status"] = r["scholarship_status"]
        out.append(item)
    return out


def get(item_id):
    conn = connect()
    row = conn.execute("SELECT * FROM requirements WHERE id = ?", (item_id,)).fetchone()
    conn.close()
    return row


def add(scholarship_id, title, category="Other", due_date="", notes=""):
    conn = connect()
    position = conn.execute(
        "SELECT COALESCE(MAX(position), 0) + 1 FROM requirements WHERE scholarship_id = ?", (scholarship_id,)
    ).fetchone()[0]
    cursor = conn.execute(
        "INSERT INTO requirements (scholarship_id, title, category, due_date, notes, position, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (scholarship_id, title, category, due_date, notes, position, _now()),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


def update(item_id, values):
    """values may include title, category, done, due_date, notes."""
    allowed = {k: v for k, v in values.items() if k in ("title", "category", "done", "due_date", "notes")}
    if "done" in allowed:
        allowed["done"] = 1 if allowed["done"] else 0
        allowed["completed_at"] = _now() if allowed["done"] else None
    if not allowed:
        return

    assignments = ", ".join(f"{k} = ?" for k in allowed)
    conn = connect()
    conn.execute(f"UPDATE requirements SET {assignments} WHERE id = ?", [*allowed.values(), item_id])
    conn.commit()
    conn.close()


def set_attachment(item_id, display_name, stored_file):
    conn = connect()
    conn.execute(
        "UPDATE requirements SET attachment_name = ?, attachment_file = ? WHERE id = ?",
        (display_name, stored_file, item_id),
    )
    conn.commit()
    conn.close()


def delete(item_id):
    conn = connect()
    conn.execute("DELETE FROM requirements WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()


# Words that suggest which category a requirement belongs to
_CATEGORY_WORDS = [
    ("Personal statement", ["personal statement"]),
    ("Essay", ["essay"]),
    ("Resume", ["resume", "résumé", "cv"]),
    ("Recommendation letter", ["recommendation", "reference letter", "letter of reference"]),
    ("Transcript", ["transcript"]),
    ("Financial aid information", ["fafsa", "financial", "sar", "student aid report", "income"]),
    ("Application form", ["application form", "form", "online application"]),
    ("Portfolio", ["portfolio"]),
    ("Supporting documents", ["document", "proof", "certificate"]),
]


def guess_category(title):
    lowered = title.lower()
    for category, words in _CATEGORY_WORDS:
        if any(re.search(rf"\b{re.escape(word.strip())}", lowered) for word in words):
            return category
    return "Other"


def split_documents(text):
    """Turn "Essay; Two recommendation letters\\nTranscript" into separate checklist items."""
    parts = re.split(r"[\n;•]+|\s-\s", text or "")
    items = []
    for part in parts:
        title = part.strip(" -*\t.,")
        if 2 <= len(title) <= 200 and title.lower() not in (i.lower() for i in items):
            items.append(title)
    return items[:25]
