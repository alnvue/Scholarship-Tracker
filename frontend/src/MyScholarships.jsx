import { useState, useEffect } from "react";
import { Icon, PageHead, EmptyState } from "./Parts.jsx";
import {
  API,
  STATUSES,
  SUBMITTED_STATUSES,
  progressFor,
  statusTone,
  windowStatus,
  daysFromToday,
  formatDate,
  money,
  loadSetting,
  saveSetting,
} from "./scholarshipUtils.js";

const EMPTY_FORM = {
  name: "",
  provider: "",
  amount: "",
  open_date: "",
  deadline: "",
  winner_date: "",
  link: "",
  description: "",
  requirements: "",
};

function sortList(list, sortBy) {
  const copy = [...list];

  if (sortBy === "deadline") copy.sort((a, b) => (a.deadline || "").localeCompare(b.deadline || ""));
  else if (sortBy === "amount") copy.sort((a, b) => (b.amount || 0) - (a.amount || 0));
  else if (sortBy === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
  else copy.sort((a, b) => b.id - a.id);

  return copy;
}

function badgeFor(s) {
  if (SUBMITTED_STATUSES.includes(s.status)) return { label: s.status, tone: statusTone(s.status) };
  return windowStatus(s);
}

function MyScholarships({ items, offline, reload }) {
  const [layout, setLayout] = useState(() => loadSetting("layout", "cards"));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState("deadline");
  const [hideClosed, setHideClosed] = useState(false);

  const [modal, setModal] = useState(null); // null, "add", or the id being edited
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");

  useEffect(() => {
    if (modal === null) return;

    function onKey(event) {
      if (event.key === "Escape") setModal(null);
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal]);

  function chooseLayout(next) {
    setLayout(next);
    saveSetting("layout", next);
  }

  function setField(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function openAdd() {
    setForm(EMPTY_FORM);
    setError("");
    setModal("add");
  }

  function openEdit(s) {
    setForm({
      name: s.name || "",
      provider: s.provider || "",
      amount: s.amount ?? "",
      open_date: s.open_date || "",
      deadline: s.deadline || "",
      winner_date: s.winner_date || "",
      link: s.link || "",
      description: s.description || "",
      requirements: s.requirements || "",
    });
    setError("");
    setModal(s.id);
  }

  function saveForm(event) {
    event.preventDefault();

    const editing = modal !== "add";

    fetch(editing ? `${API}/${modal}` : API, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    })
      .then((response) => response.json().then((body) => ({ ok: response.ok, body })))
      .then(({ ok, body }) => {
        if (!ok) {
          setError(body.error || "Could not save the scholarship.");
          return;
        }

        setModal(null);
        reload();
      })
      .catch(() => setError("Can't reach Flask. Is python app.py running?"));
  }

  function changeStatus(id, newStatus) {
    fetch(`${API}/${id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    }).then(() => reload());
  }

  function removeItem(s) {
    if (!window.confirm(`Delete "${s.name}"?`)) return;
    fetch(`${API}/${s.id}`, { method: "DELETE" }).then(() => reload());
  }

  const text = search.trim().toLowerCase();

  const visible = sortList(
    items.filter((s) => {
      const left = s.deadline ? daysFromToday(s.deadline) : 9999;

      if (hideClosed && left < 0) return false;
      if (filter === "closing" && !(left >= 0 && left <= 7)) return false;
      if (STATUSES.includes(filter) && s.status !== filter) return false;

      if (text) {
        const haystack = `${s.name} ${s.provider || ""} ${s.requirements || ""}`.toLowerCase();
        if (!haystack.includes(text)) return false;
      }

      return true;
    }),
    sortBy
  );

  const statusSelect = (s) => (
    <select
      className="select select-sm"
      value={s.status}
      onChange={(e) => changeStatus(s.id, e.target.value)}
      aria-label={`Status for ${s.name}`}
    >
      {STATUSES.map((st) => (
        <option key={st}>{st}</option>
      ))}
    </select>
  );

  const progressBar = (s) => (
    <div className="progress" role="progressbar" aria-valuenow={progressFor(s.status)} aria-valuemin="0" aria-valuemax="100">
      <span style={{ width: `${progressFor(s.status)}%` }} />
    </div>
  );

  const actions = (s) => (
    <>
      <button className="btn btn-sm" onClick={() => openEdit(s)}>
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
      <PageHead title="My Scholarships" sub="Track every application from first draft to award.">
        <button className="btn btn-primary" onClick={openAdd}>
          <Icon name="plus" size={16} /> Add scholarship
        </button>
      </PageHead>

      {offline && <div className="banner t-danger">Can't reach Flask. Start it with: python app.py</div>}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input
            className="input"
            placeholder="Search name, sponsor, requirements"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
          <option value="all">All statuses</option>
          <option value="closing">Closing within 7 days</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort">
          <option value="deadline">Sort: deadline</option>
          <option value="amount">Sort: amount</option>
          <option value="name">Sort: name</option>
          <option value="newest">Sort: newest added</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} /> Hide closed
        </label>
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
          <EmptyState title="No scholarships yet" text="Add your first scholarship, or clip one from any web page with the browser extension.">
            <button className="btn btn-primary" onClick={openAdd}>
              Add scholarship
            </button>
          </EmptyState>
        </div>
      )}

      {items.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState icon="search" title="Nothing matches" text="Try a different search or clear the filters." />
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
                    <span className="row-sub">{progressFor(s.status)}%</span>
                  </div>
                  {progressBar(s)}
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
                    <td style={{ minWidth: 120 }}>{progressBar(s)}</td>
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

      {modal !== null && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <form className="modal" onSubmit={saveForm} role="dialog" aria-modal="true" aria-label="Scholarship form">
            <div className="card-head">
              <h2 className="card-title">{modal === "add" ? "Add a scholarship" : "Edit scholarship"}</h2>
              <button type="button" className="btn btn-sm icon-btn" onClick={() => setModal(null)} aria-label="Close">
                <Icon name="x" size={16} />
              </button>
            </div>

            {error && <div className="banner t-danger">{error}</div>}

            <div className="form-grid">
              <label className="field span-2">
                <span className="field-label">Scholarship name</span>
                <input className="input" value={form.name} onChange={(e) => setField("name", e.target.value)} required autoFocus />
              </label>
              <label className="field">
                <span className="field-label">Sponsor / company</span>
                <input className="input" value={form.provider} onChange={(e) => setField("provider", e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Award amount ($)</span>
                <input className="input" type="number" min="0" value={form.amount} onChange={(e) => setField("amount", e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Application opens (optional)</span>
                <input className="input" type="date" value={form.open_date} onChange={(e) => setField("open_date", e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Application deadline</span>
                <input className="input" type="date" value={form.deadline} onChange={(e) => setField("deadline", e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Winner announced (optional)</span>
                <input className="input" type="date" value={form.winner_date} onChange={(e) => setField("winner_date", e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Official link</span>
                <input className="input" type="url" placeholder="https://" value={form.link} onChange={(e) => setField("link", e.target.value)} />
              </label>
              <label className="field span-2">
                <span className="field-label">Short description (your own words)</span>
                <textarea className="textarea" rows={2} value={form.description} onChange={(e) => setField("description", e.target.value)} />
              </label>
              <label className="field span-2">
                <span className="field-label">Requirements</span>
                <textarea className="textarea" rows={3} value={form.requirements} onChange={(e) => setField("requirements", e.target.value)} />
              </label>
            </div>

            <div className="modal-foot">
              <button type="button" className="btn" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {modal === "add" ? "Add scholarship" : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default MyScholarships;