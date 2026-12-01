import { useEffect, useRef, useState } from "react";
import { Icon } from "../Parts.jsx";
import { daysFromToday, formatDate } from "../scholarshipUtils.js";
import {
  listRequirements,
  addRequirement,
  updateRequirement,
  deleteRequirement,
  uploadAttachment,
  removeAttachment,
  attachmentUrl,
} from "./api.js";

export const CATEGORIES = [
  "Personal statement", "Essay", "Resume", "Recommendation letter", "Transcript",
  "Financial aid information", "Application form", "Portfolio", "Supporting documents", "Other",
];

function dueBadge(item) {
  if (item.done || !item.due_date) return null;
  const left = daysFromToday(item.due_date);
  if (left < 0) return { label: "Overdue", tone: "danger" };
  if (left === 0) return { label: "Due today", tone: "danger" };
  if (left <= 7) return { label: `Due in ${left}d`, tone: "warn" };
  return null;
}

function ChecklistItem({ item, onChange, onDelete, onUpload, onRemoveFile }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(item.notes || "");
  const fileInput = useRef(null);
  const badge = dueBadge(item);

  useEffect(() => setNotes(item.notes || ""), [item.notes]);

  return (
    <li className={`ck-item${item.done ? " done" : ""}`}>
      <div className="ck-main">
        <input
          type="checkbox"
          className="ck-box"
          checked={item.done}
          onChange={(e) => onChange({ done: e.target.checked })}
          aria-label={`Mark ${item.title} ${item.done ? "not done" : "done"}`}
        />
        <button type="button" className="ck-title" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="ck-name">{item.title}</span>
          <span className="ck-meta">
            {item.category}
            {item.due_date && <> · Due {formatDate(item.due_date)}</>}
            {item.has_attachment && (
              <>
                {" · "}
                <Icon name="clip" size={12} /> {item.attachment_name}
              </>
            )}
            {item.notes && !open && <> · Has notes</>}
          </span>
        </button>
        {badge && <span className={`badge t-${badge.tone}`}>{badge.label}</span>}
      </div>

      {open && (
        <div className="ck-details">
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Name</span>
              <input
                className="input"
                defaultValue={item.title}
                onBlur={(e) => {
                  const title = e.target.value.trim();
                  if (title && title !== item.title) onChange({ title });
                  else e.target.value = item.title;
                }}
              />
            </label>
            <label className="field">
              <span className="field-label">Type</span>
              <select className="input" value={item.category} onChange={(e) => onChange({ category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Due date</span>
              <input className="input" type="date" value={item.due_date || ""} onChange={(e) => onChange({ due_date: e.target.value })} />
            </label>
            <div className="field">
              <span className="field-label">Attachment</span>
              <div className="ck-file">
                {item.has_attachment ? (
                  <>
                    <a className="btn btn-sm" href={attachmentUrl(item.id)}>
                      <Icon name="clip" size={14} /> {item.attachment_name}
                    </a>
                    <button type="button" className="btn btn-sm btn-danger" onClick={onRemoveFile}>
                      Remove
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-sm" onClick={() => fileInput.current.click()}>
                    <Icon name="clip" size={14} /> Attach a file
                  </button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  accept=".pdf,.doc,.docx,.odt,.rtf,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    if (e.target.files[0]) onUpload(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
            <label className="field span-2">
              <span className="field-label">Notes</span>
              <textarea
                className="textarea"
                rows={2}
                value={notes}
                placeholder="e.g. Ask Ms. Lee by Dec 1"
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => notes !== (item.notes || "") && onChange({ notes })}
              />
            </label>
          </div>
          <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>
            <Icon name="trash" size={14} /> Delete item
          </button>
        </div>
      )}
    </li>
  );
}

// The requirements checklist for one scholarship
export default function Checklist({ scholarship, onProgress }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Other");
  const [due, setDue] = useState("");

  // Every change returns the whole updated list from the server, so the list is always correct
  async function apply(promise) {
    try {
      const next = await promise;
      setItems(next);
      setError("");
      onProgress?.();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    listRequirements(scholarship.id)
      .then(setItems)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [scholarship.id]);

  function add(name, kind) {
    const finalTitle = (name ?? title).trim();
    if (!finalTitle) return;
    apply(addRequirement(scholarship.id, { title: finalTitle, category: kind ?? category, due_date: due || scholarship.deadline || "" }));
    setTitle("");
    setCategory("Other");
  }

  function change(item, changes) {
    // Show the change right away, then confirm with the server
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, ...changes } : i)));
    apply(updateRequirement(item.id, changes));
  }

  const done = items.filter((i) => i.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  const unused = CATEGORIES.filter((c) => c !== "Other" && !items.some((i) => i.category === c));

  return (
    <div className="checklist">
      <div className="ck-progress">
        <div className="row-between">
          <strong>{items.length ? `${percent}% complete` : "No requirements yet"}</strong>
          <span className="row-sub">
            {done} of {items.length} done
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100" aria-label="Checklist progress">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>

      {error && <div className="banner t-danger">{error}</div>}
      {loading && <p className="muted-text">Loading checklist…</p>}

      <ul className="ck-list">
        {items.map((item) => (
          <ChecklistItem
            key={item.id}
            item={item}
            onChange={(changes) => change(item, changes)}
            onDelete={() => window.confirm(`Delete "${item.title}"?`) && apply(deleteRequirement(item.id))}
            onUpload={(file) => apply(uploadAttachment(item.id, file))}
            onRemoveFile={() => apply(removeAttachment(item.id))}
          />
        ))}
      </ul>

      <form
        className="ck-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className="input" placeholder="Add a requirement, e.g. 500-word essay" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New requirement" />
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Requirement type">
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input className="input ck-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" title="Due date (defaults to the deadline)" />
        <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
          Add
        </button>
      </form>

      {unused.length > 0 && (
        <div className="ck-quick">
          <span className="row-sub">Quick add:</span>
          {unused.map((c) => (
            <button key={c} type="button" className="chip" onClick={() => add(c, c)}>
              + {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
