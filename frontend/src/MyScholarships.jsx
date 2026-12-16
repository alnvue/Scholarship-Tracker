import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Icon, PageHead, EmptyState } from "./Parts.jsx";
import {
  API,
  MY_STATUSES,
  STATUSES,
  SUBMITTED_STATUSES,
  progressFor,
  statusTone,
  windowStatus,
  formatDate,
  money,
  loadSetting,
  saveSetting,
} from "./scholarshipUtils.js";
import FilterBar from "./scholarships/FilterBar.jsx";
import ScholarshipForm from "./scholarships/ScholarshipForm.jsx";
import ScholarshipDetails from "./scholarships/ScholarshipDetails.jsx";
import { EMPTY_FILTERS, matches, sortItems } from "./scholarships/filters.js";
import { createScholarship, updateScholarship, setStatus, deleteScholarship } from "./scholarships/api.js";

function badgeFor(s) {
  if (SUBMITTED_STATUSES.includes(s.status)) return { label: s.status, tone: statusTone(s.status) };
  return windowStatus(s);
}

// Two pages share this list:
// - Scholarship Database: every scholarship, whatever its status
// - My Scholarships (mineOnly): just the ones you submitted or were awarded
// Both read the same records, so changing a status moves a scholarship on or off My Scholarships by itself.
function MyScholarships({ items: allItems, mineOnly = false, offline, reload, focusId, onFocusDone, initialQuery, onNavigate }) {
  const items = useMemo(() => (mineOnly ? allItems.filter((s) => MY_STATUSES.includes(s.status)) : allItems), [allItems, mineOnly]);
  const [layout, setLayout] = useState(() => loadSetting("layout", "cards"));
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sortBy, setSortBy] = useState("status");
  const [formFor, setFormFor] = useState(null); // null, "add", or the scholarship being edited
  const [details, setDetails] = useState(null); // { id, tab }
  const [error, setError] = useState("");

  // Arrived from the top-bar search with a search already typed
  useEffect(() => {
    if (initialQuery) setFilters({ ...EMPTY_FILTERS, q: initialQuery });
  }, [initialQuery]);

  // Opened from the global search or a notification: show that scholarship's details
  useEffect(() => {
    if (focusId != null) {
      setDetails({ id: focusId, tab: "overview" });
      onFocusDone?.();
    }
  }, [focusId, onFocusDone]);

  const deferredFilters = useDeferredValue(filters);
  const visible = useMemo(
    () => sortItems(items.filter((s) => matches(s, deferredFilters)), sortBy),
    [items, deferredFilters, sortBy],
  );

  const detailsItem = details && items.find((s) => s.id === details.id);

  function chooseLayout(next) {
    setLayout(next);
    saveSetting("layout", next);
  }

  async function saveForm(data) {
    if (formFor === "add") await createScholarship(data);
    else await updateScholarship(formFor.id, data);
    setFormFor(null);
    reload();
  }

  async function changeStatus(s, status) {
    try {
      await setStatus(s.id, status);
      setError("");
    } catch (err) {
      setError(err.message);
    }
    reload();
  }

  async function removeItem(s) {
    if (!window.confirm(`Delete "${s.name}"${mineOnly ? " everywhere, including the Scholarship Database" : ""}? Its checklist and attached files will be deleted too.`)) return;
    try {
      await deleteScholarship(s.id);
      if (details?.id === s.id) setDetails(null);
    } catch (err) {
      setError(err.message);
    }
    reload();
  }

  const statusSelect = (s) => (
    <select className="select select-sm" value={s.status} onChange={(e) => changeStatus(s, e.target.value)} aria-label={`Status for ${s.name}`}>
      {STATUSES.map((st) => (
        <option key={st}>{st}</option>
      ))}
    </select>
  );

  const progress = (s) => {
    const value = progressFor(s);
    return (
      <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin="0" aria-valuemax="100" aria-label={`${s.name} progress`}>
        <span style={{ width: `${value}%` }} />
      </div>
    );
  };

  const checklistLabel = (s) => (s.req_total > 0 ? `${s.req_done}/${s.req_total} requirements` : "No checklist yet");

  const actions = (s) => (
    <>
      <button className="btn btn-sm btn-primary" onClick={() => setDetails({ id: s.id, tab: "overview" })}>
        Details
      </button>
      <button className="btn btn-sm" onClick={() => setDetails({ id: s.id, tab: "checklist" })}>
        <Icon name="check" size={14} /> Checklist
      </button>
      <button className="btn btn-sm" onClick={() => setFormFor(s)}>
        Edit
      </button>
      <details className="menu">
        <summary className="btn btn-sm" title="Add this deadline to a calendar">
          <Icon name="calendar" size={15} /> Calendar
        </summary>
        <div className="menu-pop">
          <a href={`${API}/${s.id}/calendar.ics?mode=alarms`}>Apple / Outlook (.ics)</a>
          <a href={`${API}/${s.id}/calendar.ics?mode=events`}>Google (.ics)</a>
        </div>
      </details>
      {s.link && s.link.startsWith("http") && (
        <a className="btn btn-sm" href={s.link} target="_blank" rel="noopener noreferrer">
          Official page
        </a>
      )}
      <button className="btn btn-sm btn-danger" onClick={() => removeItem(s)}>
        Delete
      </button>
    </>
  );

  return (
    <>
      {mineOnly ? (
        <PageHead title="My Scholarships" sub="Scholarships you've submitted or been awarded. They're added here automatically." />
      ) : (
        <PageHead title="Scholarship Database" sub="Track every application from research to award.">
          <button className="btn btn-primary" onClick={() => setFormFor("add")}>
            <Icon name="plus" size={16} /> Add scholarship
          </button>
        </PageHead>
      )}

      {offline && <div className="banner t-danger">Can't reach Flask. Start it with: python app.py</div>}
      {error && <div className="banner t-danger">{error}</div>}

      <div className="toolbar" style={{ marginBottom: 8 }}>
        <FilterBar
          scope="tracker"
          items={items}
          filters={filters}
          setFilters={setFilters}
          sortBy={sortBy}
          setSortBy={setSortBy}
          statuses={mineOnly ? MY_STATUSES : STATUSES}
          placeholder="Search name, sponsor, major, keywords…"
        />
        <div className="segmented" role="group" aria-label="Layout">
          <button type="button" className={layout === "cards" ? "active" : ""} onClick={() => chooseLayout("cards")} title="Card view" aria-label="Card view">
            <Icon name="grid" size={16} />
          </button>
          <button type="button" className={layout === "table" ? "active" : ""} onClick={() => chooseLayout("table")} title="Table view" aria-label="Table view">
            <Icon name="list" size={16} />
          </button>
        </div>
      </div>

      {items.length > 0 && (
        <p className="muted-text">
          Showing {visible.length} of {items.length}
        </p>
      )}

      {items.length === 0 && !offline && (
        <div className="card">
          {mineOnly ? (
            <EmptyState title="Nothing submitted yet" text="When you mark a scholarship Submitted or Awarded, it shows up here automatically.">
              <button className="btn btn-primary" onClick={() => onNavigate?.("scholarships")}>
                Open the Scholarship Database
              </button>
            </EmptyState>
          ) : (
            <EmptyState title="No scholarships yet" text="Add one yourself, or clip one from a web page with the browser extension.">
              <button className="btn btn-primary" onClick={() => setFormFor("add")}>
                Add scholarship
              </button>
            </EmptyState>
          )}
        </div>
      )}

      {items.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState icon="search" title="No scholarships match" text="Try removing a filter, or search for a different word.">
            <button className="btn" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear all filters
            </button>
          </EmptyState>
        </div>
      )}

      {visible.length > 0 && layout === "cards" && (
        <div className="cards">
          {visible.map((s) => {
            const b = badgeFor(s);
            return (
              <article className="card s-card" key={s.id}>
                <div className="s-top">
                  <div>
                    <h3 className="s-title">{s.name}</h3>
                    <div className="s-sub">{s.provider || "Sponsor not added"}</div>
                  </div>
                  <span className={`badge t-${b.tone}`}>{b.label}</span>
                </div>

                {s.description && <p className="s-desc">{s.description}</p>}

                <div className="s-meta">
                  <div>
                    <span>Award</span>
                    <strong>{money(s.amount)}</strong>
                  </div>
                  <div>
                    <span>Deadline</span>
                    <strong>{formatDate(s.deadline)}</strong>
                  </div>
                </div>

                <div>
                  <div className="row-between">
                    {statusSelect(s)}
                    <span className="row-sub">
                      {checklistLabel(s)} · {progressFor(s)}%
                    </span>
                  </div>
                  {progress(s)}
                </div>

                <div className="s-foot">{actions(s)}</div>
              </article>
            );
          })}
        </div>
      )}

      {visible.length > 0 && layout === "table" && (
        <div className="table-wrap tbl-scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>Scholarship</th>
                <th>Award</th>
                <th>Deadline</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => {
                const b = badgeFor(s);
                return (
                  <tr key={s.id}>
                    <td>
                      <div className="row-title">{s.name}</div>
                      <div className="row-sub">{s.provider || "Sponsor not added"}</div>
                    </td>
                    <td>{money(s.amount)}</td>
                    <td>
                      <div style={{ marginBottom: 4 }}>{formatDate(s.deadline)}</div>
                      <span className={`badge t-${b.tone}`}>{b.label}</span>
                    </td>
                    <td>{statusSelect(s)}</td>
                    <td style={{ minWidth: 140 }}>
                      {progress(s)}
                      <div className="row-sub" style={{ marginTop: 4 }}>
                        {checklistLabel(s)}
                      </div>
                    </td>
                    <td>
                      <div className="s-foot">{actions(s)}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {formFor !== null && (
        <ScholarshipForm scope="tracker" item={formFor === "add" ? null : formFor} onSave={saveForm} onClose={() => setFormFor(null)} />
      )}

      {detailsItem && (
        <ScholarshipDetails
          key={detailsItem.id}
          scholarship={detailsItem}
          initialTab={details.tab}
          onClose={() => setDetails(null)}
          onEdit={() => {
            setFormFor(detailsItem);
            setDetails(null);
          }}
          onChanged={reload}
        />
      )}
    </>
  );
}

export default MyScholarships;
