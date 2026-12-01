import { Icon, PageHead, EmptyState } from "./Parts.jsx";
import {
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
  "Not Started": "Start your application",
  "In Progress": "Finish and submit",
  Applied: "Confirm it was submitted",
};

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
  const total = items.length;
  const active = items.filter((s) => s.status === "In Progress" || s.status === "Applied");
  const submitted = items.filter((s) => SUBMITTED_STATUSES.includes(s.status));
  const awarded = items.filter((s) => s.status === "Awarded");
  const undecided = items.filter((s) => !DECIDED_STATUSES.includes(s.status));
  const completion = total ? Math.round((submitted.length / total) * 100) : 0;

  const todo = items
    .filter((s) => !SUBMITTED_STATUSES.includes(s.status) && s.deadline && daysFromToday(s.deadline) >= 0)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const soon = todo.filter((s) => daysFromToday(s.deadline) <= 14);

  const inFlight = items
    .filter((s) => !SUBMITTED_STATUSES.includes(s.status))
    .sort((a, b) => progressFor(b.status) - progressFor(a.status))
    .slice(0, 6);

  const recent = submitted
    .filter((s) => s.submitted_date)
    .sort((a, b) => b.submitted_date.localeCompare(a.submitted_date))
    .slice(0, 5);

  return (
    <>
      <PageHead title="Dashboard" sub="Your scholarship activity at a glance.">
        <button className="btn btn-primary" onClick={() => onNavigate("scholarships")}>
          <Icon name="cap" size={16} /> My Scholarships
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
          <div className="metrics">
            <Metric label="Scholarships tracked" value={total} />
            <Metric label="Active applications" value={active.length} sub="In progress or applied" />
            <Metric label="Submitted" value={submitted.length} sub="Including decided" />
            <Metric label="Awarded" value={awarded.length} />
            <Metric label="Potential award total" value={money(sum(undecided))} sub="Not yet awarded or declined" />
            <Metric label="Awarded total" value={money(sum(awarded))} />
            <Metric
              label="Application completion"
              value={`${completion}%`}
              bar={completion}
              sub={`${submitted.length} of ${total} submitted`}
            />
            <Metric label="Due in 14 days" value={soon.length} sub="Not yet submitted" />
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
              {todo.length === 0 && <p className="muted-text">No open tasks.</p>}
              {todo.slice(0, 5).map((s) => (
                <div className="row" key={s.id}>
                  <div className="row-main">
                    <div className="row-title">{TASKS[s.status] || "Review this application"}</div>
                    <div className="row-sub">{s.name}</div>
                  </div>
                  <span className="row-sub">Due {formatDate(s.deadline)}</span>
                </div>
              ))}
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
                    <span className="row-sub">{progressFor(s.status)}%</span>
                  </div>
                  <div className="progress" role="progressbar" aria-valuenow={progressFor(s.status)} aria-valuemin="0" aria-valuemax="100">
                    <span style={{ width: `${progressFor(s.status)}%` }} />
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