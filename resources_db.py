"""Research Hub: trusted places to look for scholarships and financial aid.

The built-in list below was checked against each official site on 2026-11-30. Descriptions are
written in our own words. You can add your own resources and notes in the app.
"""
import sqlite3
from datetime import datetime

from database import DB_FILE, connect

CATEGORIES = [
    "General scholarship databases",
    "University scholarship portals",
    "Government financial aid resources",
    "Local scholarship organizations",
    "Major-specific scholarship resources",
    "Financial aid application portals",
    "Essay and application guidance",
]

CHECKED_ON = "2026-11-30"

# (key, name, category, url, description)
BUILT_IN = [
    ("careeronestop", "CareerOneStop Scholarship Finder", "General scholarship databases",
     "https://www.careeronestop.org/Toolkit/Training/find-scholarships.aspx",
     "A free search of thousands of scholarships, fellowships, and grants, run by the U.S. Department of Labor. Filter by study level, location, and more."),
    ("bigfuture", "BigFuture Scholarship Search", "General scholarship databases",
     "https://bigfuture.collegeboard.org/scholarship-search",
     "College Board's free scholarship search, matching students with scholarship programs by profile."),
    ("fsa-scholarships", "Federal Student Aid: Finding and Applying for Scholarships", "Government financial aid resources",
     "https://studentaid.gov/understand-aid/types/scholarships",
     "The U.S. Department of Education's guide to where scholarships come from, how to apply, and how they affect other aid."),
    ("nasfaa-states", "State Financial Aid Programs (NASFAA)", "Government financial aid resources",
     "https://www.nasfaa.org/state_financial_aid_programs",
     "A map linking to each state's education agency, where state grants and scholarships for residents are listed."),
    ("college-navigator", "College Navigator", "University scholarship portals",
     "https://nces.ed.gov/collegenavigator/",
     "The U.S. Department of Education's college search. Look up any college to find its website and financial aid information, then check its own scholarship page."),
    ("community-foundations", "Community Foundation Locator", "Local scholarship organizations",
     "https://cof.org/community-foundation-locator",
     "Find community foundations near you. Many run local scholarships with smaller applicant pools."),
    ("swe", "Society of Women Engineers Scholarships", "Major-specific scholarship resources",
     "https://swe.org/scholarships/",
     "Scholarships for women studying engineering, engineering technology, and computer science. Professional associations in other fields often run similar programs."),
    ("fafsa", "FAFSA (Free Application for Federal Student Aid)", "Financial aid application portals",
     "https://studentaid.gov/h/apply-for-aid/fafsa",
     "The official, free application for federal grants, work-study, and loans. Many states and colleges use it too."),
    ("css-profile", "CSS Profile", "Financial aid application portals",
     "https://cssprofile.collegeboard.org/",
     "College Board's application that many colleges and scholarship programs use to award their own (non-federal) aid."),
    ("essay-tips", "Scholarship Essay Tips for Student Writers", "Essay and application guidance",
     "https://scholarshipamerica.org/blog/scholarship-essay-tips-for-student-writers/",
     "Advice from the nonprofit Scholarship America on planning, outlining, and reviewing scholarship essays."),
    ("ftc-scams", "How to Avoid Scholarship and Financial Aid Scams", "Essay and application guidance",
     "https://consumer.ftc.gov/articles/how-avoid-scholarship-and-financial-aid-scams",
     "The Federal Trade Commission's guide to spotting scholarship scams. You should never have to pay to find or apply for aid."),
]


def _now():
    return datetime.now().isoformat(timespec="seconds")


def create_resources_table():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS resources (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            builtin_key TEXT UNIQUE,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            url TEXT NOT NULL,
            description TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            checked_on TEXT,
            created_at TEXT
        )
    """)
    # Add built-in resources that aren't there yet. Your notes on existing ones are never touched.
    for key, name, category, url, description in BUILT_IN:
        conn.execute(
            "INSERT OR IGNORE INTO resources (builtin_key, name, category, url, description, checked_on, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (key, name, category, url, description, CHECKED_ON, _now()),
        )
    conn.commit()
    conn.close()


def list_all():
    conn = connect()
    rows = conn.execute("SELECT * FROM resources ORDER BY builtin_key IS NULL, id").fetchall()
    conn.close()
    return [{**dict(r), "built_in": r["builtin_key"] is not None} for r in rows]


def get(resource_id):
    conn = connect()
    row = conn.execute("SELECT * FROM resources WHERE id = ?", (resource_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def add(name, category, url, description, notes):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.execute(
        "INSERT INTO resources (name, category, url, description, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (name, category, url, description, notes, _now()),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


def update(resource_id, values):
    allowed = {k: v for k, v in values.items() if k in ("name", "category", "url", "description", "notes")}
    if not allowed:
        return
    assignments = ", ".join(f"{k} = ?" for k in allowed)
    conn = sqlite3.connect(DB_FILE)
    conn.execute(f"UPDATE resources SET {assignments} WHERE id = ?", [*allowed.values(), resource_id])
    conn.commit()
    conn.close()


def delete(resource_id):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("DELETE FROM resources WHERE id = ? AND builtin_key IS NULL", (resource_id,))
    conn.commit()
    conn.close()
