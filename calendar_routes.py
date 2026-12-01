from datetime import date, datetime, timedelta, timezone

from flask import Blueprint, Response, abort, request

from database import SUBMITTED_STATUSES, get_scholarships, list_scholarships_full
from requirements_db import list_open_with_dates

calendar_bp = Blueprint("calendar", __name__)

# Edit these to change the reminders: (days before the deadline, label)
REMINDER_DAYS = [(30, "30 days"), (7, "7 days"), (2, "48 hours")]
ALERT_HOUR = 9  # alerts arrive at 9:00 AM, your local time


def escape(text):
    text = str(text or "")
    text = text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return text.replace("\r\n", "\n").replace("\n", "\\n")


def fold(line):
    # Calendar files limit each line to 75 bytes, so long lines wrap
    raw = line.encode("utf-8")
    chunks = []
    limit = 75

    while len(raw) > limit:
        cut = limit
        while cut > 0 and (raw[cut] & 0xC0) == 0x80:
            cut -= 1
        chunks.append(raw[:cut].decode("utf-8"))
        raw = raw[cut:]
        limit = 74

    chunks.append(raw.decode("utf-8"))
    return "\r\n ".join(chunks)


def make_event(uid, stamp, day, summary, description, url="", alarms=None):
    lines = [
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{stamp}",
        f"DTSTART;VALUE=DATE:{day.strftime('%Y%m%d')}",
        f"DTEND;VALUE=DATE:{(day + timedelta(days=1)).strftime('%Y%m%d')}",
        f"SUMMARY:{escape(summary)}",
        f"DESCRIPTION:{escape(description)}",
        "TRANSP:TRANSPARENT",
    ]

    if url.startswith(("http://", "https://")) and " " not in url:
        lines.append(f"URL:{url}")

    for days, label in alarms or []:
        hours_before = days * 24 - ALERT_HOUR
        alert_text = escape(f"{label} until deadline: {summary}")
        lines += [
            "BEGIN:VALARM",
            "ACTION:DISPLAY",
            f"DESCRIPTION:{alert_text}",
            f"TRIGGER:-PT{hours_before}H",
            "END:VALARM",
        ]

    lines.append("END:VEVENT")
    return lines


def events_for(row, mode, stamp, today):
    scholarship_id, name, amount, deadline_text = row[0], row[1], row[2], row[3]
    status, provider, link = row[5], row[7] or "", row[8] or ""

    try:
        due = date.fromisoformat(deadline_text)
    except (TypeError, ValueError):
        return []

    details = []
    if provider:
        details.append(f"Provider: {provider}")
    if amount:
        details.append(f"Amount: ${amount:,.0f}")
    details.append(f"Status: {status}")
    if link:
        details.append(f"Official page: {link}")
    description = "\n".join(details)

    alarms = REMINDER_DAYS if mode == "alarms" else None
    lines = make_event(
        f"scholarship-{scholarship_id}-deadline@scholarship-tracker",
        stamp,
        due,
        f"DEADLINE: {name}",
        description,
        link,
        alarms,
    )

    if mode == "events":
        for days, label in REMINDER_DAYS:
            day = due - timedelta(days=days)
            if day >= today:
                lines += make_event(
                    f"scholarship-{scholarship_id}-{days}d@scholarship-tracker",
                    stamp,
                    day,
                    f"{label} left: {name}",
                    f"{label} until the {name} deadline on {deadline_text}.\n{description}",
                    link,
                )

    return lines


def get_mode():
    mode = request.args.get("mode", "alarms")
    return mode if mode in ("alarms", "events") else "alarms"


def extra_events(stamp, scholarship_id=None):
    """Requirement due dates, follow-ups, and winner announcements."""
    lines = []
    scholarships = {s["id"]: s for s in list_scholarships_full()}

    for s in scholarships.values():
        if scholarship_id is not None and s["id"] != scholarship_id:
            continue
        link = s.get("link") or ""
        if s.get("follow_up_date"):
            try:
                lines += make_event(
                    f"scholarship-{s['id']}-followup@scholarship-tracker", stamp, date.fromisoformat(s["follow_up_date"]),
                    f"Follow up: {s['name']}", "Your follow-up date from Scholarship Tracker.", link,
                )
            except ValueError:
                pass
        if s.get("winner_date") and s["status"] == "Submitted":
            try:
                lines += make_event(
                    f"scholarship-{s['id']}-winners@scholarship-tracker", stamp, date.fromisoformat(s["winner_date"]),
                    f"Winners announced: {s['name']}", "Check your email and the official page.", link,
                )
            except ValueError:
                pass

    for r in list_open_with_dates():
        s = scholarships.get(r["scholarship_id"])
        if s is None or s["status"] in SUBMITTED_STATUSES:
            continue
        if scholarship_id is not None and s["id"] != scholarship_id:
            continue
        try:
            lines += make_event(
                f"requirement-{r['id']}@scholarship-tracker", stamp, date.fromisoformat(r["due_date"]),
                f"Due: {r['title']} ({s['name']})", f"Checklist item ({r['category']}) for {s['name']}.", s.get("link") or "",
            )
        except ValueError:
            pass

    return lines


def calendar_response(rows, mode, filename, scholarship_id=None, subscription=False):
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    today = date.today()

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Scholarship Tracker//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Scholarship Tracker",
    ]
    if subscription:
        # Ask calendar apps to check for changes every hour
        lines += ["REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"]

    for row in rows:
        lines += events_for(row, mode, stamp, today)
    lines += extra_events(stamp, scholarship_id)

    lines.append("END:VCALENDAR")
    body = "\r\n".join(fold(line) for line in lines) + "\r\n"

    headers = {} if subscription else {"Content-Disposition": f'attachment; filename="{filename}"'}
    return Response(body, mimetype="text/calendar", headers=headers)


@calendar_bp.route("/api/scholarships/<int:scholarship_id>/calendar.ics")
def one_calendar(scholarship_id):
    rows = [row for row in get_scholarships() if row[0] == scholarship_id]
    if not rows:
        abort(404)

    return calendar_response(rows, get_mode(), f"scholarship-{scholarship_id}-deadline.ics", scholarship_id=scholarship_id)


def _open_rows():
    today = date.today().isoformat()
    return [row for row in get_scholarships() if row[5] not in SUBMITTED_STATUSES and (row[3] or "") >= today]


@calendar_bp.route("/api/calendar.ics")
def all_calendar():
    """A one-time download. Re-download it to pick up changes."""
    return calendar_response(_open_rows(), get_mode(), "scholarship-deadlines.ics")


@calendar_bp.route("/api/calendar/feed.ics")
def calendar_feed():
    """A one-way subscription: calendar apps re-read this address on their own to stay up to date."""
    return calendar_response(_open_rows(), get_mode(), "scholarship-tracker.ics", subscription=True)
