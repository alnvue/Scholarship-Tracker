import { useEffect, useState } from "react";
import { Icon, PageHead, EmptyState } from "../Parts.jsx";
import { money } from "../scholarshipUtils.js";
import { getAnalytics, reportCsvUrl } from "./api.js";
import { BarList, ColumnChart } from "./Charts.jsx";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return { label: `${MONTHS[month - 1]} ${year}`, short: MONTHS[month - 1] };
}

export function Tile({ label, value, sub }) {
  return (
    <div className="card metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {sub && <div className="metric-sub">{sub}</div>}
    </div>
  );
}

export default function AnalyticsPage({ itemsSignature }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAnalytics()
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((err) => setError(err.message));
  }, [itemsSignature]);

  const t = data?.totals;

  return (
    <>
      <PageHead title="Analytics" sub="How your applications are going, in numbers.">
        <a className="btn" href={reportCsvUrl}>
          <Icon name="download" size={16} /> Download CSV
        </a>
        <button className="btn" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </PageHead>

      {error && <div className="banner t-danger">{error}</div>}
      {!data && !error && <p className="muted-text">Loading…</p>}

      {data && t.tracked === 0 && (
        <div className="card">
          <EmptyState icon="chart" title="Nothing to analyze yet" text="Add scholarships to the Scholarship Database and your numbers will show up here." />
        </div>
      )}

      {data && t.tracked > 0 && (
        <>
          <div className="metrics">
            <Tile label="Scholarships researched" value={t.researched} sub="In your tracker, plus database listings marked researched" />
            <Tile label="Applications started" value={t.started} sub="Moved past Researched at some point" />
            <Tile label="Submitted" value={t.submitted} sub="Including ones already decided" />
            <Tile label="Awards received" value={t.awarded} />
            <Tile
              label="Award rate"
              value={t.award_rate === null ? "–" : `${t.award_rate}%`}
              sub={t.decided ? `${t.awarded} awarded of ${t.decided} decided` : "Shows once a result comes in"}
            />
            <Tile label="Potential award value" value={money(t.potential_funding)} sub="Not yet awarded or declined" />
            <Tile label="Awarded funding" value={money(t.secured_funding)} />
            <Tile label="Average completion" value={`${t.avg_completion}%`} sub="Across all applications" />
            <Tile
              label="Days from adding to submitting"
              value={t.avg_days_to_submit === null ? "–" : t.avg_days_to_submit}
              sub={
                t.avg_days_to_submit === null
                  ? "Shows after you submit a scholarship added from now on"
                  : `Average over ${t.days_to_submit_count} application${t.days_to_submit_count === 1 ? "" : "s"}`
              }
            />
          </div>

          <div className="cols">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Application pipeline</h2>
              </div>
              <BarList ariaLabel="Scholarships by status" items={data.funnel.map((f) => ({ label: f.status, value: f.count }))} />
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Requirements done, by type</h2>
              </div>
              {data.requirements_by_category.length === 0 ? (
                <p className="muted-text">Add checklist items to your scholarships to see this.</p>
              ) : (
                <BarList
                  ariaLabel="Percent of requirements done by type"
                  max={100}
                  format={(v) => `${v}%`}
                  items={data.requirements_by_category.map((c) => ({
                    label: c.category,
                    value: Math.round((c.done / c.total) * 100),
                    sub: `(${c.done}/${c.total})`,
                  }))}
                />
              )}
            </div>
          </div>

          <div className="cols">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Open deadlines by month</h2>
              </div>
              <ColumnChart
                ariaLabel="Open application deadlines in each of the next 12 months"
                data={data.deadlines_by_month.map((m) => ({ ...monthLabel(m.month), value: m.count, amount: m.amount }))}
                detail={(d) => `${money(d.amount)} in awards`}
              />
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">Applications submitted by month</h2>
              </div>
              <ColumnChart
                ariaLabel="Applications submitted in each of the last 12 months"
                data={data.submissions_by_month.map((m) => ({ ...monthLabel(m.month), value: m.count }))}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2 className="card-title">Completion by application</h2>
            </div>
            <BarList
              ariaLabel="Completion of each application"
              max={100}
              format={(v) => `${v}%`}
              items={data.applications.map((a) => ({
                label: a.name,
                value: a.progress,
                sub: a.req_total ? `(${a.req_done}/${a.req_total} · ${a.status})` : `(${a.status})`,
              }))}
            />
          </div>

          <p className="muted-text" style={{ marginTop: 12 }}>
            Time spent working on each scholarship isn't tracked. "Days from adding to submitting" counts calendar days between adding a
            scholarship and marking it Submitted.
          </p>
        </>
      )}
    </>
  );
}
