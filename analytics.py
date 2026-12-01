"""Numbers for the dashboard, the Analytics page, and the CSV report."""
import csv
import io
import sqlite3
from collections import Counter
from datetime import date

from database import DB_FILE, STATUSES, SUBMITTED_STATUSES, list_scholarships_full

STATUS_PROGRESS = {"Researched": 0, "In Progress": 50, "Submitted": 100, "Awarded": 100, "Declined": 100}


def progress_for(s):
    """Same rule as the app: the checklist when there is one, otherwise the status."""
    if s["req_total"] and s["status"] not in SUBMITTED_STATUSES:
        return round(s["req_done"] / s["req_total"] * 100)
    return STATUS_PROGRESS.get(s["status"], 0)


def _amount(value):
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def _month_key(d):
    return f"{d.year}-{d.month:02d}"


def summary(today=None):
    today = today or date.today()
    items = list_scholarships_full()

    conn = sqlite3.connect(DB_FILE)
    reached_in_progress = {
        row[0] for row in conn.execute(
            "SELECT DISTINCT scholarship_id FROM status_history WHERE status != 'Researched'"
        )
    }
    researched_listings = conn.execute(
        "SELECT COUNT(*) FROM catalog c WHERE c.researched = 1 "
        "AND NOT EXISTS (SELECT 1 FROM scholarships s WHERE s.catalog_id = c.id)"
    ).fetchone()[0]
    req_rows = conn.execute(
        "SELECT r.category, r.done FROM requirements r JOIN scholarships s ON s.id = r.scholarship_id"
    ).fetchall()
    conn.close()

    by_status = Counter(s["status"] for s in items)
    submitted = [s for s in items if s["status"] in SUBMITTED_STATUSES]
    awarded = [s for s in items if s["status"] == "Awarded"]
    decided = by_status["Awarded"] + by_status["Declined"]
    started = [s for s in items if s["status"] != "Researched" or s["id"] in reached_in_progress]

    # Days from adding a scholarship to submitting it (only for ones added after the app began recording dates)
    durations = []
    for s in submitted:
        if s.get("created_at") and s.get("submitted_date"):
            try:
                durations.append((date.fromisoformat(s["submitted_date"]) - date.fromisoformat(s["created_at"][:10])).days)
            except ValueError:
                pass

    # Open deadlines in each of the next 12 months
    months = []
    for i in range(12):
        y, m = divmod(today.month - 1 + i, 12)
        months.append(date(today.year + y, m + 1, 1))
    upcoming = {_month_key(m): {"month": _month_key(m), "count": 0, "amount": 0.0} for m in months}
    for s in items:
        if s["status"] in SUBMITTED_STATUSES or not s["deadline"]:
            continue
        try:
            key = _month_key(date.fromisoformat(s["deadline"]))
        except ValueError:
            continue
        if key in upcoming:
            upcoming[key]["count"] += 1
            upcoming[key]["amount"] += _amount(s["amount"])

    # Submissions in each of the last 12 months
    past = []
    for i in range(11, -1, -1):
        y, m = divmod(today.month - 1 - i, 12)
        past.append(_month_key(date(today.year + y, m + 1, 1)))
    sent = {k: 0 for k in past}
    for s in submitted:
        if s.get("submitted_date") and s["submitted_date"][:7] in sent:
            sent[s["submitted_date"][:7]] += 1

    categories = {}
    for category, done in req_rows:
        c = categories.setdefault(category, {"category": category, "done": 0, "total": 0})
        c["total"] += 1
        c["done"] += 1 if done else 0

    req_total = sum(c["total"] for c in categories.values())
    req_done = sum(c["done"] for c in categories.values())

    return {
        "totals": {
            "tracked": len(items),
            "researched": len(items) + researched_listings,
            "started": len(started),
            "active": by_status["In Progress"],
            "submitted": len(submitted),
            "awarded": by_status["Awarded"],
            "declined": by_status["Declined"],
            "decided": decided,
            "award_rate": round(by_status["Awarded"] / decided * 100) if decided else None,
            "potential_funding": sum(_amount(s["amount"]) for s in items if s["status"] not in ("Awarded", "Declined")),
            "secured_funding": sum(_amount(s["award_amount"] if s.get("award_amount") not in (None, "") else s["amount"]) for s in awarded),
            "avg_completion": round(sum(progress_for(s) for s in items) / len(items)) if items else 0,
            "avg_days_to_submit": round(sum(durations) / len(durations)) if durations else None,
            "days_to_submit_count": len(durations),
            "requirements_done": req_done,
            "requirements_total": req_total,
        },
        "funnel": [{"status": st, "count": by_status[st]} for st in STATUSES],
        "deadlines_by_month": list(upcoming.values()),
        "submissions_by_month": [{"month": k, "count": v} for k, v in sent.items()],
        "requirements_by_category": sorted(categories.values(), key=lambda c: -c["total"]),
        "applications": sorted(
            (
                {
                    "id": s["id"], "name": s["name"], "status": s["status"], "deadline": s["deadline"],
                    "progress": progress_for(s), "req_done": s["req_done"], "req_total": s["req_total"],
                }
                for s in items
            ),
            key=lambda a: (a["status"] in SUBMITTED_STATUSES, a["deadline"] or "9999"),
        ),
    }


def _safe_cell(value):
    """Stop spreadsheet apps from treating a cell like =SUM(...) as a formula."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@") else text


def scholarships_csv():
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow([
        "Name", "Sponsor", "Status", "Award amount", "Amount awarded", "Deadline", "Submitted on",
        "Checklist done", "Checklist total", "Progress %", "Major", "Location", "Education level",
        "Minimum GPA", "Follow-up date", "Official link",
    ])
    for s in sorted(list_scholarships_full(), key=lambda s: s["deadline"] or ""):
        writer.writerow([_safe_cell(v) for v in [
            s["name"], s.get("provider"), s["status"], s["amount"], s.get("award_amount"), s["deadline"],
            s.get("submitted_date"), s["req_done"], s["req_total"], progress_for(s), s.get("majors"),
            s.get("location"), s.get("education_level"), s.get("min_gpa"), s.get("follow_up_date"), s.get("link"),
        ]])
    return "﻿" + out.getvalue()  # the mark at the start helps Excel read accents correctly
