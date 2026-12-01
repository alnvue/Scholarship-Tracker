import { useEffect, useRef, useState } from "react";
import { Icon } from "../Parts.jsx";
import { STATUSES, statusTone, formatDate, money, progressFor, windowStatus } from "../scholarshipUtils.js";
import { getScholarship, setStatus, updateScholarship } from "./api.js";
import Checklist from "./Checklist.jsx";

const EDITABLE = [
  "name", "provider", "amount", "deadline", "requirements", "link", "description", "open_date",
  "winner_date", "follow_up_date", "award_amount", "award_notes", "award_type", "eligibility",
  "majors", "location", "education_level", "min_gpa", "citizenship", "required_documents", "source",
];

function payloadFrom(s, changes) {
  const data = {};
  for (const key of EDITABLE) data[key] = s[key] ?? "";
  return { ...data, ...changes };
}

function Info({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="dt-info">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function formatStamp(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

// Everything about one tracked scholarship
export default function ScholarshipDetails({ scholarship: s, initialTab = "overview", onClose, onEdit, onChanged }) {
  const [tab, setTab] = useState(initialTab);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [award, setAward] = useState({ amount: s.award_amount ?? "", notes: s.award_notes ?? "" });
  // Every change made in this window. Each save sends all of them, so a quick second save
  // can't undo the first one before the list has refreshed.
  const edits = useRef({});
  const [followUp, setFollowUp] = useState(s.follow_up_date || "");

  useEffect(() => {
    getScholarship(s.id)
      .then((full) => setHistory(full.history || []))
      .catch(() => {});
  }, [s.id, s.status]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function run(promise) {
    try {
      await promise;
      setError("");
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  function save(changes) {
    edits.current = { ...edits.current, ...changes };
    return run(updateScholarship(s.id, payloadFrom(s, edits.current)));
  }
  const w = windowStatus(s);
  const progress = progressFor(s);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal dt-modal" role="dialog" aria-modal="true" aria-label={`${s.name} details`}>
        <div className="dt-head">
          <div>
            <h2 className="dt-title">{s.name}</h2>
            <div className="row-sub">{s.provider || "Sponsor not added"}</div>
          </div>
          <button type="button" className="btn btn-sm icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="dt-status">
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Status</span>
            <select className="select" value={s.status} onChange={(e) => run(setStatus(s.id, e.target.value))}>
              {STATUSES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          </label>
          <div className="dt-progress">
            <div className="row-between">
              <span className="field-label">Application progress</span>
              <strong>{progress}%</strong>
            </div>
            <div className="progress">
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className="row-sub">
              {s.req_total > 0 ? `${s.req_done} of ${s.req_total} requirements done` : "Add requirements to track progress in detail"}
            </div>
          </div>
        </div>

        {error && <div className="banner t-danger">{error}</div>}

        <div className="doc-tabs" role="tablist">
          {[
            ["overview", "Overview"],
            ["checklist", `Checklist${s.req_total ? ` (${s.req_done}/${s.req_total})` : ""}`],
            ["history", "History"],
          ].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="dt-body">
            <div className="dt-grid">
              <Info label="Award">{money(s.amount)}</Info>
              <Info label="Award type">{s.award_type}</Info>
              <Info label="Deadline">
                {formatDate(s.deadline)} <span className={`badge t-${w.tone}`}>{w.label}</span>
              </Info>
              <Info label="Application opens">{s.open_date && formatDate(s.open_date)}</Info>
              <Info label="Winner announced">{s.winner_date && formatDate(s.winner_date)}</Info>
              <Info label="Submitted on">{s.submitted_date && formatDate(s.submitted_date)}</Info>
              <Info label="Major / field">{s.majors}</Info>
              <Info label="Location">{s.location}</Info>
              <Info label="Education level">{s.education_level}</Info>
              <Info label="Minimum GPA">{s.min_gpa}</Info>
              <Info label="Citizenship / residency">{s.citizenship}</Info>
              <Info label="Source">{s.source}</Info>
            </div>

            <div className="form-grid">
              <label className="field">
                <span className="field-label">Follow-up date</span>
                <input
                  className="input"
                  type="date"
                  value={followUp}
                  onChange={(e) => {
                    setFollowUp(e.target.value);
                    save({ follow_up_date: e.target.value });
                  }}
                />
                <span className="field-hint">A reminder to check in, e.g. after submitting. Shows on the dashboard and calendar.</span>
              </label>
            </div>

            {(s.status === "Awarded" || s.award_amount || s.award_notes) && (
              <div className="dt-award">
                <h3 className="card-title">Award information</h3>
                <div className="form-grid">
                  <label className="field">
                    <span className="field-label">Amount awarded ($)</span>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      value={award.amount}
                      placeholder={String(s.amount ?? "")}
                      onChange={(e) => setAward((a) => ({ ...a, amount: e.target.value }))}
                      onBlur={() => String(award.amount) !== String(s.award_amount ?? "") && save({ award_amount: award.amount })}
                    />
                  </label>
                  <label className="field span-2">
                    <span className="field-label">Award notes</span>
                    <textarea
                      className="textarea"
                      rows={2}
                      placeholder="e.g. Paid to school in two parts, thank-you letter due Jan 15"
                      value={award.notes}
                      onChange={(e) => setAward((a) => ({ ...a, notes: e.target.value }))}
                      onBlur={() => award.notes !== (s.award_notes ?? "") && save({ award_notes: award.notes })}
                    />
                  </label>
                </div>
              </div>
            )}

            {s.description && <Info label="Description">{s.description}</Info>}
            {s.eligibility && <Info label="Eligibility">{s.eligibility}</Info>}
            {s.requirements && <Info label="Requirement notes">{s.requirements}</Info>}

            <div className="dt-actions">
              {s.link && (
                <a className="btn btn-sm" href={s.link} target="_blank" rel="noopener noreferrer">
                  <Icon name="external" size={14} /> Official page
                </a>
              )}
              <button className="btn btn-sm" onClick={onEdit}>
                Edit details
              </button>
            </div>
          </div>
        )}

        {tab === "checklist" && <Checklist scholarship={s} onProgress={onChanged} />}

        {tab === "history" && (
          <ol className="dt-history">
            {history.length === 0 && <li className="muted-text">Status changes will be listed here.</li>}
            {history.map((h, i) => (
              <li key={i}>
                <span className={`badge t-${statusTone(h.status)}`}>{h.status}</span>
                <span className="row-sub">{formatStamp(h.changed_at)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
