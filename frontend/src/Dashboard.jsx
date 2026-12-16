import { useEffect, useState } from "react";
import { Icon, PageHead, EmptyState } from "./Parts.jsx";
import { upcomingRequirements } from "./scholarships/api.js";
import { BarList } from "./insights/Charts.jsx";
import AchievementsPanel from "./insights/AchievementsPanel.jsx";
import {
  STATUSES,
  SUBMITTED_STATUSES,
  DECIDED_STATUSES,
  progressFor,
  statusTone,
  windowStatus,
  daysFromToday,
  formatDate,
  money,
} from "./scholarshipUtils.js";

const sum = (list) => list.reduce((total, s) => total + (Number(s.amount) || 0), 0);

const TASKS = {
  Researched: "Start your application",
  "In Progress": "Finish and submit",
};

// Checklist items, follow-ups, and applications to start, soonest first
function buildTasks(items, requirements) {
  const tasks = [];
  const open = (s) => !SUBMITTED_STATUSES.includes(s.status);

  for (const r of requirements) {
    if (SUBMITTED_STATUSES.includes(r.scholarship_status)) continue;
    tasks.push({ key: `r${r.id}`, title: r.title, sub: `${r.scholarship_name} · ${r.category}`, date: r.due_date, scholarshipId: r.scholarship_id });
  }
  for (const s of items) {
    if (s.follow_up_date && daysFromToday(s.follow_up_date) >= -7) {
      tasks.push({ key: `f${s.id}`, title: "Follow up", sub: s.name, date: s.follow_up_date, scholarshipId: s.id });
    }
    // Applications without a checklist still get a reminder from their status
    if (open(s) && !s.req_total && s.deadline && daysFromToday(s.deadline) >= 0) {
      tasks.push({ key: `s${s.id}`, title: TASKS[s.status] || "Review this application", sub: s.name, date: s.deadline, scholarshipId: s.id });
    }
  }
  return tasks.sort((a, b) => a.date.localeCompare(b.date));
}

function Metric({ label, value, sub, bar }) {
  return (
    <div className="card metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {bar !== undefined && (
        <div className="progress" role="progressbar" aria-valuenow={bar} aria-valuemin="0" aria-valuemax="100">
          <span style={{ width: `${bar}%` }} />
        </div>
      )}
      {sub && <div className="metric-sub">{sub}</div>}
    </div>
  );
}

function Dashboard({ items, offline, onNavigate }) {
  const [requirements, setRequirements] = useState([]);

  // Reload checklist due dates whenever checklist progress or statuses change
  const signature = items.map((s) => `${s.id}:${s.status}:${s.req_done}/${s.req_total}`).join(",");
  useEffect(() => {
    upcomingRequirements()
      .then(setRequirements)
      .catch(() => {});
  }, [signature]);

  const total = items.length;
  const active = items.filter((s) => s.status === "In Progress");
  const submitted = items.filter((s) => SUBMITTED_STATUSES.includes(s.status));
  const awarded = items.filter((s) => s.status === "Awarded");
  const undecided = items.filter((s) => !DECIDED_STATUSES.includes(s.status));
  const completion = total ? Math.round((submitted.length / total) * 100) : 0;
  const reqTotal = items.reduce((n, s) => n + (s.req_total || 0), 0);
  const reqDone = items.reduce((n, s) => n + (s.req_done || 0), 0);
  const tasks = buildTasks(items, requirements);
  const awardedTotal = awarded.reduce((n, s) => n + (Number(s.award_amount != null && s.award_amount !== "" ? s.award_amount : s.amount) || 0), 0);
  const decided = items.filter((s) => DECIDED_STATUSES.includes(s.status));
  const pipeline = STATUSES.map((st) => ({ label: st, value: items.filter((s) => s.status === st).length }));
  const nextUp = tasks.slice(0, 3);

  const todo = items
    .filter((s) => !SUBMITTED_STATUSES.includes(s.status) && s.deadline && daysFromToday(s.deadline) >= 0)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const soon = todo.filter((s) => daysFromToday(s.deadline) <= 14);

  const inFlight = items
    .filter((s) => !SUBMITTED_STATUSES.includes(s.status))
    .sort((a, b) => progressFor(b) - progressFor(a))
    .slice(0, 6);

  const recent = submitted
    .filter((s) => s.submitted_date)
    .sort((a, b) => b.submitted_date.localeCompare(a.submitted_date))
    .slice(0, 5);

  return (
    <>
      <PageHead title="Dashboard" sub="Your scholarship activity at a glance.">
        <button className="btn btn-primary" onClick={() => onNavigate("scholarships")}>
          <Icon name="database" size={16} /> Scholarship Database
        </button>
      </PageHead>

      {offline && <div className="banner t-danger">Can't reach Flask. Start it with: python app.py</div>}

      {total === 0 && !offline ? (
        <div className="card">
          <EmptyState
            title="No scholarships yet"
            text="Add your first scholarship, or clip one from any web page with the browser extension."
          >
            <button className="btn btn-primary" onClick={() => onNavigate("scholarships")}>
              Add a scholarship
            </button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="card next-up">
            <div className="card-head">
              <h2 className="card-title">What to do next</h2>
              <button className="link-btn" onClick={() => onNavigate("analytics")}>
                See analytics
              </button>
            </div>
            {nextUp.length === 0 && <p className="muted-text">You're all caught up. Add a scholarship or check the Research Hub for new ones.</p>}
            <ol className="next-list">
              {nextUp.map((t) => {
                const left = daysFromToday(t.date);
                return (
                  <li key={t.key}>
                    <div className="row-main">
                      <div className="row-title">{t.title}</div>
                      <div className="row-sub">{t.sub}</div>
                    </div>
                    <span className={`badge t-${left < 0 ? "danger" : left <= 7 ? "warn" : "muted"}`}>
                      {left < 0 ? "Overdue" : left === 0 ? "Today" : left === 1 ? "Tomorrow" : `In ${left} days`}
                    </span>
                    <button className="btn btn-sm" onClick={() => onNavigate("scholarships", { focusId: t.scholarshipId })}>
                      Open
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="metrics">
            <Metric label="Scholarships researched" value={total} sub="In your tracker" />
            <Metric label="Active applications" value={active.length} sub="In progress" />
            <Metric label="Submitted" value={submitted.length} sub="Including decided" />
            <Metric label="Completed applications" value={decided.length} sub="A decision came back" />
            <Metric label="Awarded" value={awarded.length} />
            <Metric label="Potential funding" value={money(sum(undecided))} sub="Not yet awarded or declined" />
            <Metric label="Secured funding" value={money(awardedTotal)} sub="From awarded scholarships" />
            <Metric
              label="Application completion"
              value={`${completion}%`}
              bar={completion}
              sub={`${submitted.length} of ${total} submitted`}
            />
            <Metric label="Due in 14 days" value={soon.length} sub="Not yet submitted" />
            <Metric
              label="Requirements done"
              value={reqTotal ? `${Math.round((reqDone / reqTotal) * 100)}%` : "–"}
              bar={reqTotal ? Math.round((reqDone / reqTotal) * 100) : 0}
              sub={reqTotal ? `${reqDone} of ${reqTotal} checklist items` : "Add checklists in the Scholarship Database"}
            />
          </div>

          <div className="cols">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Application pipeline</h2>
              </div>
              <BarList ariaLabel="Scholarships by status" items={pipeline} />
            </div>
            <AchievementsPanel signature={signature} />
          </div>

          <div className="cols">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Upcoming deadlines</h2>
              </div>
              {todo.length === 0 && <p className="muted-text">Nothing due. You're all caught up.</p>}
              {todo.slice(0, 5).map((s) => {
                const w = windowStatus(s);
                return (
                  <div className="row" key={s.id}>
                    <div className="row-main">
                      <div className="row-title">{s.name}</div>
                      <div className="row-sub">
                        {s.provider || "Sponsor not added"} · {formatDate(s.deadline)}
                      </div>
                    </div>
                    <span className={`badge t-${w.tone}`}>{w.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Upcoming tasks</h2>
              </div>
              {tasks.length === 0 && <p className="muted-text">No open tasks.</p>}
              {tasks.slice(0, 6).map((t) => {
                const left = daysFromToday(t.date);
                return (
                  <button className="row row-btn" key={t.key} onClick={() => onNavigate("scholarships", { focusId: t.scholarshipId })}>
                    <div className="row-main">
                      <div className="row-title">{t.title}</div>
                      <div className="row-sub">{t.sub}</div>
                    </div>
                    <span className={`row-sub${left < 0 ? " t-danger-text" : ""}`}>{left < 0 ? `Overdue · ${formatDate(t.date)}` : `Due ${formatDate(t.date)}`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cols">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Scholarship progress</h2>
              </div>
              {inFlight.length === 0 && <p className="muted-text">Everything is submitted.</p>}
              {inFlight.map((s) => (
                <div key={s.id} style={{ marginBottom: 14 }}>
                  <div className="row-between">
                    <span className="row-title">{s.name}</span>
                    <span className="row-sub">
                      {s.req_total ? `${s.req_done}/${s.req_total} · ` : ""}
                      {progressFor(s)}%
                    </span>
                  </div>
                  <div className="progress" role="progressbar" aria-valuenow={progressFor(s)} aria-valuemin="0" aria-valuemax="100">
                    <span style={{ width: `${progressFor(s)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Recent activity</h2>
              </div>
              {recent.length === 0 && <p className="muted-text">Submitted applications will show up here.</p>}
              {recent.map((s) => (
                <div className="row" key={s.id}>
                  <div className="row-main">
                    <div className="row-title">{s.name}</div>
                    <div className="row-sub">Submitted {formatDate(s.submitted_date)}</div>
                  </div>
                  <span className={`badge t-${statusTone(s.status)}`}>{s.status}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default Dashboard;