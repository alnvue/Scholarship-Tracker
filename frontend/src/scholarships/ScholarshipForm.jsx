import { useEffect, useState } from "react";
import { Icon } from "../Parts.jsx";
import { EDUCATION_LEVELS, CITIZENSHIP_OPTIONS, AWARD_TYPES } from "./filters.js";

const BLANK = {
  name: "", sponsor: "", amount: "", award_type: "", open_date: "", deadline: "", winner_date: "",
  link: "", description: "", eligibility: "", majors: "", location: "", education_level: "",
  min_gpa: "", citizenship: "", required_documents: "", requirements: "", source: "",
  follow_up_date: "", award_amount: "", award_notes: "", verified: false,
};

// Tracker items say provider/link, database listings say sponsor/url. The form uses one set of names.
function toForm(item) {
  if (!item) return BLANK;
  const out = { ...BLANK };
  for (const key of Object.keys(BLANK)) if (item[key] != null) out[key] = item[key];
  out.sponsor = item.provider ?? item.sponsor ?? "";
  out.link = item.link ?? item.url ?? "";
  out.verified = !!item.verified;
  return out;
}

function fromForm(form, scope) {
  const data = { ...form };
  if (scope === "tracker") {
    data.provider = form.sponsor;
    delete data.sponsor;
    delete data.verified;
  } else {
    data.url = form.link;
    delete data.link;
    delete data.requirements;
    delete data.follow_up_date;
    delete data.award_amount;
    delete data.award_notes;
  }
  return data;
}

function Field({ label, children, wide, hint }) {
  return (
    <label className={`field${wide ? " span-2" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

// Add or edit a scholarship. scope is "tracker" or "catalog".
export default function ScholarshipForm({ scope, item, onSave, onClose }) {
  const [form, setForm] = useState(() => toForm(item));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showMore, setShowMore] = useState(() => {
    const f = toForm(item);
    return scope === "catalog" || !!(f.majors || f.location || f.education_level || f.min_gpa || f.citizenship || f.eligibility || f.award_type);
  });

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const levels = form.education_level ? form.education_level.split(",").map((l) => l.trim()).filter(Boolean) : [];

  function toggleLevel(level) {
    const next = levels.includes(level) ? levels.filter((l) => l !== level) : [...levels, level];
    set("education_level", EDUCATION_LEVELS.filter((l) => next.includes(l)).join(", "));
  }

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(fromForm(form, scope));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const isCatalog = scope === "catalog";
  const title = item ? (isCatalog ? "Edit listing" : "Edit scholarship") : isCatalog ? "Add to the database" : "Add a scholarship";

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-head">
          <h2 className="card-title">{title}</h2>
          <button type="button" className="btn btn-sm icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        {error && <div className="banner t-danger">{error}</div>}
        {isCatalog && (
          <p className="muted-text">
            Only add real scholarships you've found, and copy details from the official page. Mark a listing as checked only after
            you've confirmed it there yourself.
          </p>
        )}

        <div className="form-grid">
          <Field label="Scholarship name" wide>
            <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required autoFocus />
          </Field>
          <Field label="Sponsor or organization">
            <input className="input" value={form.sponsor} onChange={(e) => set("sponsor", e.target.value)} />
          </Field>
          <Field label="Award amount ($)">
            <input className="input" type="number" min="0" value={form.amount} onChange={(e) => set("amount", e.target.value)} required={!isCatalog} />
          </Field>
          <Field label="Application opens">
            <input className="input" type="date" value={form.open_date} onChange={(e) => set("open_date", e.target.value)} />
          </Field>
          <Field label="Application deadline">
            <input className="input" type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} required={!isCatalog} />
          </Field>
          <Field label="Winner announced">
            <input className="input" type="date" value={form.winner_date} onChange={(e) => set("winner_date", e.target.value)} />
          </Field>
          <Field label="Official application link">
            <input className="input" type="url" placeholder="https://" value={form.link} onChange={(e) => set("link", e.target.value)} />
          </Field>
          <Field label="Short description (your own words)" wide>
            <textarea className="textarea" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          {isCatalog ? (
            <Field label="Required documents" wide hint="One per line. These become the checklist when you save it to your tracker.">
              <textarea className="textarea" rows={3} value={form.required_documents} onChange={(e) => set("required_documents", e.target.value)} />
            </Field>
          ) : (
            <Field label="Requirements (notes)" wide hint="Use the checklist in Details to track each requirement.">
              <textarea className="textarea" rows={2} value={form.requirements} onChange={(e) => set("requirements", e.target.value)} />
            </Field>
          )}
        </div>

        <button type="button" className="btn btn-sm form-more" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>
          {showMore ? "Hide eligibility details" : "Add eligibility details (major, location, GPA…)"}
        </button>

        {showMore && (
          <div className="form-grid">
            <Field label="Award type">
              <select className="input" value={form.award_type} onChange={(e) => set("award_type", e.target.value)}>
                <option value="">Not specified</option>
                {AWARD_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Minimum GPA">
              <input className="input" type="number" min="0" max="5" step="0.01" value={form.min_gpa ?? ""} onChange={(e) => set("min_gpa", e.target.value)} />
            </Field>
            <Field label="Major or field of study" hint="Separate with commas, or write Any">
              <input className="input" value={form.majors} onChange={(e) => set("majors", e.target.value)} placeholder="e.g. Computer Science, Engineering" />
            </Field>
            <Field label="Location" hint="State, city, or Nationwide">
              <input className="input" value={form.location} onChange={(e) => set("location", e.target.value)} />
            </Field>
            <Field label="Citizenship or residency">
              <input className="input" list="citizenship-options" value={form.citizenship} onChange={(e) => set("citizenship", e.target.value)} />
              <datalist id="citizenship-options">
                {CITIZENSHIP_OPTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <fieldset className="field span-2 level-checks">
              <legend className="field-label">Education level</legend>
              {EDUCATION_LEVELS.map((level) => (
                <label key={level} className="check">
                  <input type="checkbox" checked={levels.includes(level)} onChange={() => toggleLevel(level)} /> {level}
                </label>
              ))}
            </fieldset>
            <Field label="Eligibility rules" wide>
              <textarea className="textarea" rows={2} value={form.eligibility} onChange={(e) => set("eligibility", e.target.value)} />
            </Field>
            {!isCatalog && (
              <Field label="Required documents" wide>
                <textarea className="textarea" rows={2} value={form.required_documents} onChange={(e) => set("required_documents", e.target.value)} />
              </Field>
            )}
          </div>
        )}

        <div className="form-grid" style={{ marginTop: 12 }}>
          <Field label={isCatalog ? "Where you found it (source)" : "Source (optional)"} wide hint={isCatalog ? "Needed if there's no official link, e.g. 'School counselor's list, Nov 2026'" : undefined}>
            <input className="input" value={form.source} onChange={(e) => set("source", e.target.value)} />
          </Field>
          {isCatalog && (
            <label className="check span-2">
              <input type="checkbox" checked={form.verified} onChange={(e) => set("verified", e.target.checked)} /> I checked these details on the
              official page today
            </label>
          )}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : item ? "Save changes" : isCatalog ? "Add listing" : "Add scholarship"}
          </button>
        </div>
      </form>
    </div>
  );
}
