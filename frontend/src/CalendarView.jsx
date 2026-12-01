import { useEffect, useMemo, useState } from "react";
import { upcomingRequirements } from "./scholarships/api.js";
import { Icon, PageHead } from "./Parts.jsx";
import { API_ROOT, SUBMITTED_STATUSES, daysFromToday, formatDate, money } from "./scholarshipUtils.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;

function toneFor(s) {
  if (SUBMITTED_STATUSES.includes(s.status)) return "ok";

  const left = daysFromToday(s.deadline);
  if (left < 0) return "muted";
  if (left <= 7) return "danger";
  return "info";
}

// The Flask address calendar apps use directly (they don't go through the Vite dev server)
const FEED_URL = "http://127.0.0.1:5000/api/calendar/feed.ics";

function CalendarSync() {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard?.writeText(FEED_URL).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="card cal-sync">
      <div className="cal-sync-option">
        <h3>Download a copy</h3>
        <p className="muted-text">A one-time snapshot of your open deadlines, checklist due dates, and follow-ups. Download it again after changes.</p>
        <div className="s-foot">
          <a className="btn btn-sm" href={`${API_ROOT}/calendar.ics?mode=alarms`}>
            Apple / Outlook (.ics)
          </a>
          <a className="btn btn-sm" href={`${API_ROOT}/calendar.ics?mode=events`}>
            Google (.ics)
          </a>
        </div>
      </div>
      <div className="cal-sync-option">
        <h3>Subscribe (one-way, stays up to date)</h3>
        <p className="muted-text">
          Your calendar app re-checks this address about every hour and shows changes from the tracker. Works in Apple Calendar and Outlook
          on this computer while <code>python app.py</code> is running. Google Calendar can't reach an address on your own computer, so
          use the download for Google until the app is online.
        </p>
        <div className="s-foot">
          <a className="btn btn-sm btn-primary" href={FEED_URL.replace("http://", "webcal://")}>
            Subscribe in my calendar app
          </a>
          <button className="btn btn-sm" onClick={copy}>
            {copied ? "Copied" : "Copy address"}
          </button>
        </div>
      </div>
      <div className="cal-sync-option">
        <h3>Two-way sync</h3>
        <p className="muted-text">
          Not available yet. Syncing changes both ways with Google or Outlook needs user accounts and sign-in with Google and Microsoft,
          which are planned (see docs/next-steps-plan.md).
        </p>
      </div>
    </div>
  );
}

function CalendarView({ items }) {
  const [showSync, setShowSync] = useState(false);
  const [requirements, setRequirements] = useState([]);
  const signature = items.map((s) => `${s.id}:${s.status}:${s.req_done}/${s.req_total}`).join(",");
  useEffect(() => {
    upcomingRequirements()
      .then(setRequirements)
      .catch(() => {});
  }, [signature]);

  const now = new Date();
  const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());

  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState(todayKey);

  const byDay = useMemo(() => {
    const map = {};

    function add(key, event) {
      if (!map[key]) map[key] = [];
      map[key].push(event);
    }

    for (const s of items) {
      if (s.deadline) add(s.deadline, { id: `d${s.id}`, label: s.name, kind: "Deadline", tone: toneFor(s), s });
      if (s.winner_date) add(s.winner_date, { id: `w${s.id}`, label: s.name, kind: "Winner announced", tone: "warn", s });
      if (s.follow_up_date) add(s.follow_up_date, { id: `f${s.id}`, label: `Follow up: ${s.name}`, kind: "Follow-up", tone: "follow", s });
    }

    const byId = Object.fromEntries(items.map((s) => [s.id, s]));
    for (const r of requirements) {
      const s = byId[r.scholarship_id];
      if (s) add(r.due_date, { id: `r${r.id}`, label: `${r.title}: ${s.name}`, kind: `Requirement due (${r.category})`, tone: "req", s });
    }

    return map;
  }, [items, requirements]);

  function shift(delta) {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  function goToday() {
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelected(todayKey);
  }

  const offset = new Date(cursor.year, cursor.month, 1).getDay();
  const cells = Array.from({ length: 42 }, (_, i) => new Date(cursor.year, cursor.month, 1 - offset + i));
  const picked = byDay[selected] || [];

  return (
    <>
      <PageHead title="Calendar" sub="Deadlines, requirement due dates, follow-ups, and announcements in one place.">
        <button className="btn" onClick={() => setShowSync((v) => !v)} aria-expanded={showSync}>
          <Icon name="calendar" size={16} /> Add to my calendar
        </button>
      </PageHead>

      {showSync && <CalendarSync />}

      <div className="cal-bar">
        <button className="btn btn-sm icon-btn" onClick={() => shift(-1)} aria-label="Previous month">
          <Icon name="left" size={16} />
        </button>
        <div className="cal-month">
          {MONTHS[cursor.month]} {cursor.year}
        </div>
        <button className="btn btn-sm icon-btn" onClick={() => shift(1)} aria-label="Next month">
          <Icon name="right" size={16} />
        </button>
        <button className="btn btn-sm" onClick={goToday}>
          Today
        </button>
      </div>

      <div className="cal-grid">
        {DOW.map((d) => (
          <div className="cal-dow" key={d}>
            {d}
          </div>
        ))}

        {cells.map((d) => {
          const key = keyOf(d.getFullYear(), d.getMonth(), d.getDate());
          const events = byDay[key] || [];
          const classes = ["cal-day"];
          if (d.getMonth() !== cursor.month) classes.push("dim");
          if (key === todayKey) classes.push("today");
          if (key === selected) classes.push("selected");

          return (
            <button key={key} type="button" className={classes.join(" ")} onClick={() => setSelected(key)} aria-label={`${formatDate(key)}, ${events.length} events`}>
              <span className="cal-num">{d.getDate()}</span>
              {events.slice(0, 2).map((e) => (
                <span key={e.id} className={`cal-chip t-${e.tone}`}>
                  {e.label}
                </span>
              ))}
              {events.length > 2 && <span className="cal-more">+{events.length - 2} more</span>}
            </button>
          );
        })}
      </div>

      <div className="legend">
        <span className="t-danger"><i />Due within 7 days</span>
        <span className="t-info"><i />Upcoming deadline</span>
        <span className="t-ok"><i />Submitted</span>
        <span className="t-warn"><i />Winner announced</span>
        <span className="t-req"><i />Requirement due</span>
        <span className="t-follow"><i />Follow-up</span>
        <span className="t-muted"><i />Past</span>
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">{formatDate(selected)}</h2>
        </div>
        {picked.length === 0 && <p className="muted-text">Nothing on this day.</p>}
        {picked.map((e) => (
          <div className="row" key={e.id}>
            <div className="row-main">
              <div className="row-title">{e.label}</div>
              <div className="row-sub">
                {e.kind} · {e.s.provider || "Sponsor not added"} · {money(e.s.amount)}
              </div>
            </div>
            <span className={`badge t-${e.tone}`}>{e.s.status}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export default CalendarView;