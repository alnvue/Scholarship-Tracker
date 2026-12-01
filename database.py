import os
import shutil
import sqlite3
from datetime import date, datetime

DB_FILE = "scholarships.db"

# ---------------- Application statuses ----------------
# The five stages an application moves through, in order.
STATUSES = ["Researched", "In Progress", "Submitted", "Awarded", "Declined"]

# Statuses that mean the application has been sent in
SUBMITTED_STATUSES = ("Submitted", "Awarded", "Declined")

# Older versions of the app used these labels. They are converted once, automatically.
OLD_STATUS_MAP = {
    "Not Started": "Researched",
    "Applied": "Submitted",
    "Not Selected": "Declined",
}

# The original columns, in order. main.py and calendar_routes.py read rows by position,
# so new columns are only ever added to the END of this list.
COLUMNS = (
    "id, name, amount, deadline, requirements, status, "
    "submitted_date, provider, link, description, open_date, winner_date"
)

# Columns added for search, filters, award info, and follow-ups
NEW_COLUMNS = [
    "submitted_date",
    "provider",
    "link",
    "description",
    "open_date",
    "winner_date",
    "follow_up_date",
    "award_amount",
    "award_notes",
    "award_type",
    "eligibility",
    "majors",
    "location",
    "education_level",
    "min_gpa",
    "citizenship",
    "required_documents",
    "source",
    "catalog_id",
    "created_at",
]

# Columns that hold numbers instead of text
NUMBER_COLUMNS = {"award_amount": "REAL", "min_gpa": "REAL", "catalog_id": "INTEGER"}

# Fields a person can edit on a scholarship (status has its own route)
EDITABLE = [
    "name", "amount", "deadline", "requirements", "provider", "link", "description",
    "open_date", "winner_date", "follow_up_date", "award_amount", "award_notes",
    "award_type", "eligibility", "majors", "location", "education_level", "min_gpa",
    "citizenship", "required_documents", "source",
]


def connect():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def _now():
    return datetime.now().isoformat(timespec="seconds")


def _backup_once(reason):
    """Copy the database before changing existing data, so nothing can be lost."""
    if not os.path.exists(DB_FILE):
        return
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = f"scholarships.backup-{stamp}.db"
    shutil.copy2(DB_FILE, backup)
    print(f"Backed up the database to {backup} before {reason}.")


def create_tables():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS scholarships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            amount REAL,
            deadline TEXT,
            requirements TEXT,
            status TEXT DEFAULT 'Researched'
        )
    """)

    for column in NEW_COLUMNS:
        kind = NUMBER_COLUMNS.get(column, "TEXT")
        try:
            cursor.execute(f"ALTER TABLE scholarships ADD COLUMN {column} {kind}")
        except sqlite3.OperationalError:
            pass  # column already exists

    # Every status change, so the details view can show a history
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS status_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scholarship_id INTEGER NOT NULL,
            status TEXT NOT NULL,
            changed_at TEXT NOT NULL
        )
    """)

    # The requirements checklist: one row per item
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS requirements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scholarship_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            category TEXT DEFAULT 'Other',
            done INTEGER DEFAULT 0,
            due_date TEXT,
            notes TEXT DEFAULT '',
            attachment_name TEXT,
            attachment_file TEXT,
            position INTEGER DEFAULT 0,
            created_at TEXT,
            completed_at TEXT
        )
    """)

    # Convert old status labels to the new five-stage system (only runs if any are left)
    old_labels = list(OLD_STATUS_MAP) + [""]
    placeholders = ", ".join("?" for _ in old_labels)
    needs_update = cursor.execute(
        f"SELECT COUNT(*) FROM scholarships WHERE status IS NULL OR status IN ({placeholders})", old_labels
    ).fetchone()[0]

    if needs_update:
        conn.commit()
        conn.close()
        _backup_once("converting old status labels")
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        for old, new in OLD_STATUS_MAP.items():
            cursor.execute("UPDATE scholarships SET status = ? WHERE status = ?", (new, old))
        cursor.execute("UPDATE scholarships SET status = 'Researched' WHERE status IS NULL OR status = ''")

    conn.commit()
    conn.close()


# ---------------- Reading ----------------

def get_scholarships():
    """Rows as tuples in the original column order (used by main.py and the calendar export)."""
    conn = sqlite3.connect(DB_FILE)
    rows = conn.execute(f"SELECT {COLUMNS} FROM scholarships").fetchall()
    conn.close()
    return rows


def get_upcoming_scholarships():
    conn = sqlite3.connect(DB_FILE)
    placeholders = ", ".join("?" for _ in SUBMITTED_STATUSES)
    rows = conn.execute(
        f"SELECT {COLUMNS} FROM scholarships WHERE status NOT IN ({placeholders}) ORDER BY deadline ASC",
        SUBMITTED_STATUSES,
    ).fetchall()
    conn.close()
    return rows


def list_scholarships_full():
    """Every scholarship with all fields, plus checklist progress."""
    conn = connect()
    rows = conn.execute("""
        SELECT s.*,
            (SELECT COUNT(*) FROM requirements r WHERE r.scholarship_id = s.id) AS req_total,
            (SELECT COUNT(*) FROM requirements r WHERE r.scholarship_id = s.id AND r.done = 1) AS req_done,
            (SELECT MIN(due_date) FROM requirements r
                WHERE r.scholarship_id = s.id AND r.done = 0 AND r.due_date IS NOT NULL AND r.due_date != '') AS next_req_due
        FROM scholarships s
    """).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_scholarship(scholarship_id):
    conn = connect()
    row = conn.execute("SELECT * FROM scholarships WHERE id = ?", (scholarship_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def find_duplicate(name, provider, exclude_id=None):
    """Another scholarship with the same name and sponsor (ignoring case and spaces)."""
    conn = connect()
    row = conn.execute(
        "SELECT id, name FROM scholarships "
        "WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND LOWER(TRIM(COALESCE(provider, ''))) = LOWER(TRIM(?)) "
        "AND id != ?",
        (name, provider or "", exclude_id or -1),
    ).fetchone()
    conn.close()
    return dict(row) if row else None


# ---------------- Writing ----------------

def add_scholarship(name, amount, deadline, requirements, **extra):
    """Add a scholarship. Extra fields (provider, link, majors, ...) are optional."""
    values = {"name": name, "amount": amount, "deadline": deadline, "requirements": requirements}
    values.update({k: v for k, v in extra.items() if k in EDITABLE or k == "catalog_id"})
    values["status"] = "Researched"
    values["created_at"] = _now()

    columns = ", ".join(values)
    placeholders = ", ".join("?" for _ in values)

    conn = sqlite3.connect(DB_FILE)
    cursor = conn.execute(f"INSERT INTO scholarships ({columns}) VALUES ({placeholders})", list(values.values()))
    new_id = cursor.lastrowid
    conn.execute(
        "INSERT INTO status_history (scholarship_id, status, changed_at) VALUES (?, 'Researched', ?)",
        (new_id, _now()),
    )
    conn.commit()
    conn.close()
    return new_id


def update_scholarship(scholarship_id, name, amount, deadline, requirements, **extra):
    values = {"name": name, "amount": amount, "deadline": deadline, "requirements": requirements}
    values.update({k: v for k, v in extra.items() if k in EDITABLE})

    assignments = ", ".join(f"{column} = ?" for column in values)

    conn = sqlite3.connect(DB_FILE)
    conn.execute(f"UPDATE scholarships SET {assignments} WHERE id = ?", [*values.values(), scholarship_id])
    conn.commit()
    conn.close()


def update_status(scholarship_id, new_status):
    if new_status not in STATUSES:
        new_status = OLD_STATUS_MAP.get(new_status)
        if new_status is None:
            raise ValueError("Unknown status")

    conn = sqlite3.connect(DB_FILE)
    current = conn.execute("SELECT status FROM scholarships WHERE id = ?", (scholarship_id,)).fetchone()
    if current is None:
        conn.close()
        return False

    if new_status in SUBMITTED_STATUSES:
        # Keep the first submission date if it moves from Submitted to Awarded or Declined
        conn.execute(
            "UPDATE scholarships SET status = ?, submitted_date = COALESCE(submitted_date, ?) WHERE id = ?",
            (new_status, date.today().isoformat(), scholarship_id),
        )
    else:
        conn.execute(
            "UPDATE scholarships SET status = ?, submitted_date = NULL WHERE id = ?",
            (new_status, scholarship_id),
        )

    if current[0] != new_status:
        conn.execute(
            "INSERT INTO status_history (scholarship_id, status, changed_at) VALUES (?, ?, ?)",
            (scholarship_id, new_status, _now()),
        )

    conn.commit()
    conn.close()
    return True


def get_status_history(scholarship_id):
    conn = connect()
    rows = conn.execute(
        "SELECT status, changed_at FROM status_history WHERE scholarship_id = ? ORDER BY changed_at, id",
        (scholarship_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def delete_scholarship(scholarship_id):
    """Delete a scholarship and everything attached to it. Returns attachment files to remove."""
    conn = sqlite3.connect(DB_FILE)
    files = [
        r[0]
        for r in conn.execute(
            "SELECT attachment_file FROM requirements WHERE scholarship_id = ? AND attachment_file IS NOT NULL",
            (scholarship_id,),
        )
    ]
    conn.execute("DELETE FROM requirements WHERE scholarship_id = ?", (scholarship_id,))
    conn.execute("DELETE FROM status_history WHERE scholarship_id = ?", (scholarship_id,))
    conn.execute("DELETE FROM scholarships WHERE id = ?", (scholarship_id,))
    conn.commit()
    conn.close()
    return files


if __name__ == "__main__":
    create_tables()
    print("Database ready!")
