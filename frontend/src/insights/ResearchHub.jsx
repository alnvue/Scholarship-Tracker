import { useEffect, useMemo, useState } from "react";
import { Icon, PageHead } from "../Parts.jsx";
import { formatDate } from "../scholarshipUtils.js";
import { addResource, deleteResource, getResources, updateResource } from "./api.js";

function Notes({ resource, onSaved }) {
  const [notes, setNotes] = useState(resource.notes || "");
  const [state, setState] = useState("");

  async function save() {
    if (notes === (resource.notes || "")) return;
    setState("Saving…");
    try {
      await updateResource(resource.id, { notes });
      setState("Saved");
      onSaved();
    } catch (err) {
      setState(err.message);
    }
  }

  return (
    <label className="field" style={{ margin: 0 }}>
      <span className="field-label">
        Your notes {state && <span className="hub-state">· {state}</span>}
      </span>
      <textarea className="textarea hub-notes" rows={2} value={notes} placeholder="e.g. Checked Nov 2026, filter by Texas" onChange={(e) => setNotes(e.target.value)} onBlur={save} />
    </label>
  );
}

function AddForm({ categories, onAdded, onCancel }) {
  const [form, setForm] = useState({ name: "", url: "", category: categories[0], description: "", notes: "" });
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    try {
      await addResource(form);
      onAdded();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="card hub-add" onSubmit={submit}>
      <div className="card-head">
        <h2 className="card-title">Add a resource</h2>
      </div>
      {error && <div className="banner t-danger">{error}</div>}
      <div className="form-grid">
        <label className="field">
          <span className="field-label">Name</span>
          <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required autoFocus />
        </label>
        <label className="field">
          <span className="field-label">Category</span>
          <select className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field span-2">
          <span className="field-label">Official link</span>
          <input className="input" type="url" placeholder="https://" value={form.url} onChange={(e) => set("url", e.target.value)} required />
        </label>
        <label className="field span-2">
          <span className="field-label">What it's for</span>
          <input className="input" value={form.description} onChange={(e) => set("description", e.target.value)} />
        </label>
      </div>
      <div className="modal-foot" style={{ marginTop: 0 }}>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Add resource
        </button>
      </div>
    </form>
  );
}

export default function ResearchHub() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);

  const load = () =>
    getResources()
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  const q = search.trim().toLowerCase();
  const visible = useMemo(
    () => (data?.items || []).filter((r) => !q || `${r.name} ${r.description} ${r.notes} ${r.category}`.toLowerCase().includes(q)),
    [data, q],
  );

  async function remove(r) {
    if (!window.confirm(`Remove "${r.name}"?`)) return;
    try {
      await deleteResource(r.id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageHead title="Research Hub" sub="Trusted places to find scholarships and financial aid. Free to use: you never have to pay to find aid.">
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Add resource
        </button>
      </PageHead>

      {error && <div className="banner t-danger">{error}</div>}
      {adding && data && (
        <AddForm
          categories={data.categories}
          onCancel={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            load();
          }}
        />
      )}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input className="input" placeholder="Search resources and your notes" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {data &&
        data.categories.map((category) => {
          const list = visible.filter((r) => r.category === category);
          if (!list.length) return null;
          return (
            <section key={category} className="hub-section" aria-labelledby={`hub-${category}`}>
              <h2 className="hub-heading" id={`hub-${category}`}>
                {category}
              </h2>
              <div className="cards">
                {list.map((r) => (
                  <article key={r.id} className="card s-card">
                    <div className="s-top">
                      <h3 className="s-title">{r.name}</h3>
                      {r.built_in ? (
                        <span className="badge t-ok" title="Link checked against the official site">
                          <Icon name="shield" size={12} /> Checked {formatDate(r.checked_on)}
                        </span>
                      ) : (
                        <span className="badge t-muted">Added by you</span>
                      )}
                    </div>
                    {r.description && <p className="hub-desc">{r.description}</p>}
                    <Notes resource={r} onSaved={load} />
                    <div className="s-foot">
                      <a className="btn btn-sm btn-primary" href={r.url} target="_blank" rel="noopener noreferrer">
                        <Icon name="external" size={14} /> Open site
                      </a>
                      <span className="hub-domain">{new URL(r.url).hostname.replace(/^www\./, "")}</span>
                      {!r.built_in && (
                        <button className="btn btn-sm btn-danger" onClick={() => remove(r)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}

      {data && visible.length === 0 && <p className="muted-text">No resources match "{search}".</p>}

      <p className="muted-text" style={{ marginTop: 16 }}>
        Links marked "Checked" were confirmed on the official site on that date. Sites change, so if a link moves, search for the
        organization's name.
      </p>
    </>
  );
}
