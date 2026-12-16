import { useRef, useState } from "react";
import { Icon, PageHead } from "../Parts.jsx";
import { getPrivate, removePhoto, savePrivate, saveProfile, uploadPhoto } from "./api.js";
import Avatar from "./Avatar.jsx";
import Banner from "./Banners.jsx";
import PhotoPicker from "./PhotoPicker.jsx";

const EMPTY_PRIVATE = { birth_date: "", email: "", phone: "" };

// "2005-12-25" -> "25/12/05"
const showDate = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "");

// "25/12/05" -> "2005-12-25". Returns null if it isn't a real date.
// Two-digit years mean the most recent one that has already happened: 05 is 2005, 98 is 1998.
function readDate(text) {
  if (!text.trim()) return "";
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!m) return null;
  const [day, month] = [Number(m[1]), Number(m[2])];
  const make = (year) => new Date(year, month - 1, day);
  let year = Number(m[3]);
  if (m[3].length === 2) {
    year += 2000;
    if (make(year) > new Date()) year -= 100;
  }
  const date = make(year);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Adds the slashes while you type: 2512 -> 25/12/
function typeDate(next, before) {
  if (next.length < before.length || /\/\//.test(next)) return next.replace("//", "/");
  const clean = next.replace(/[^\d/]/g, "");
  return /^\d{2}$|^\d{1,2}\/\d{2}$/.test(clean) ? `${clean}/` : clean;
}

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="row-sub">{hint}</span>}
    </label>
  );
}

function AboutCard({ profile, onProfile }) {
  const fromProfile = (p) => ({ name: p.name, about: p.about, school: p.school, major: p.major });
  const [form, setForm] = useState(() => fromProfile(profile));
  const [note, setNote] = useState(null);
  const changed = Object.keys(form).some((k) => form[k].trim() !== profile[k]);
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setNote(null);
  };

  async function save(e) {
    e.preventDefault();
    try {
      const saved = await saveProfile(form);
      onProfile(saved);
      setForm(fromProfile(saved));
      setNote({ tone: "ok", text: "Saved!" });
    } catch (err) {
      setNote({ tone: "danger", text: err.message });
    }
  }

  return (
    <form className="card" onSubmit={save}>
      <div className="card-head">
        <h2 className="card-title">About you</h2>
      </div>
      <Field label="Name">
        <input className="input" value={form.name} onChange={set("name")} maxLength={80} autoComplete="off" />
      </Field>
      <Field label="Description">
        <textarea className="textarea" value={form.about} onChange={set("about")} maxLength={600} placeholder="A few words about yourself" />
      </Field>
      <Field label="School">
        <input className="input" value={form.school} onChange={set("school")} maxLength={120} autoComplete="off" />
      </Field>
      <Field label="Major" hint="Leave empty if you don't have one. It will show as N/A.">
        <input className="input" value={form.major} onChange={set("major")} maxLength={120} placeholder="N/A" autoComplete="off" />
      </Field>
      <div className="pf-actions">
        <button className="btn btn-primary" disabled={!changed}>
          Save
        </button>
        {note && (
          <span className={`pf-note t-${note.tone}`} role="status">
            {note.text}
          </span>
        )}
      </div>
    </form>
  );
}

// Private details stay hidden, and aren't even loaded, until you ask for them
function PrivateCard({ profile, onProfile }) {
  const [form, setForm] = useState(null);
  const [note, setNote] = useState(null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function show() {
    try {
      const saved = { ...EMPTY_PRIVATE, ...(profile.has_private ? await getPrivate() : {}) };
      setForm({ ...saved, birth_date: showDate(saved.birth_date) });
      setNote(null);
    } catch (err) {
      setNote({ tone: "danger", text: err.message });
    }
  }

  async function save(e) {
    e.preventDefault();
    const birth_date = readDate(form.birth_date);
    if (birth_date === null) {
      setNote({ tone: "danger", text: "Enter your birth date as dd/mm/yy, like 25/12/05." });
      return;
    }
    try {
      await savePrivate({ ...form, birth_date });
      onProfile({ ...profile, has_private: Object.values(form).some((v) => v.trim()) });
      setForm(null);
      setNote({ tone: "ok", text: "Saved and hidden again." });
    } catch (err) {
      setNote({ tone: "danger", text: err.message });
    }
  }

  return (
    <form className="card" onSubmit={save} autoComplete="off">
      <div className="card-head">
        <h2 className="card-title pf-title">
          <Icon name="lock" size={16} /> Private details
        </h2>
      </div>
      <p className="muted-text">Encrypted on this computer and never shown anywhere else in the app.</p>

      {form ? (
        <>
          <Field label="Birth date" hint="Day first, then month, then year.">
            <input
              className="input"
              value={form.birth_date}
              onChange={(e) => setForm((f) => ({ ...f, birth_date: typeDate(e.target.value, f.birth_date) }))}
              placeholder="dd/mm/yy"
              inputMode="numeric"
              maxLength={10}
              autoComplete="off"
            />
          </Field>
          <Field label="Email">
            <input className="input" type="text" inputMode="email" value={form.email} onChange={set("email")} maxLength={254} autoComplete="off" />
          </Field>
          <Field label="Phone number">
            <input className="input" type="text" inputMode="tel" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="off" />
          </Field>
        </>
      ) : (
        <dl className="pf-hidden">
          {["Birth date", "Email", "Phone number"].map((label) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{profile.has_private ? "••••••••" : "Not added"}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="pf-actions">
        {form ? (
          <>
            <button className="btn btn-primary">Save and hide</button>
            <button type="button" className="btn" onClick={() => setForm(null)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={show}>
            <Icon name="eye" size={15} /> {profile.has_private ? "Show and edit" : "Add details"}
          </button>
        )}
        {note && (
          <span className={`pf-note t-${note.tone}`} role="status">
            {note.text}
          </span>
        )}
      </div>
    </form>
  );
}

export default function ProfilePage({ profile, onProfile, onNavigate }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const input = useRef(null);

  async function remove() {
    if (!window.confirm("Remove your profile picture?")) return;
    try {
      onProfile(await removePhoto());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageHead title="Profile" sub="Your picture, school, and details.">
        <button className="btn" onClick={() => onNavigate("shop")}>
          <Icon name="bag" size={16} /> Change banner or border
        </button>
      </PageHead>

      {!profile && <div className="banner t-danger">Can't load your profile. Is python app.py running?</div>}
      {error && <div className="banner t-danger">{error}</div>}

      {profile && (
        <>
          <section className="card pf-hero">
            <Banner id={profile.banner} />
            <div className="pf-hero-body">
              <Avatar profile={profile} size={104} />
              <div className="pf-who">
                <h2>{profile.name || "Add your name"}</h2>
                <p className="row-sub">
                  {profile.school || "School not added"} · Major: {profile.major || "N/A"}
                </p>
                {profile.about && <p className="pf-about">{profile.about}</p>}
              </div>
              <div className="pf-photo-actions">
                <button type="button" className="btn btn-sm" onClick={() => input.current.click()}>
                  <Icon name="camera" size={15} /> {profile.photo ? "Change picture" : "Add picture"}
                </button>
                {profile.photo && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={remove}>
                    Remove
                  </button>
                )}
                <input
                  ref={input}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => {
                    setFile(e.target.files[0] || null);
                    e.target.value = ""; // so the same file can be picked again
                  }}
                />
              </div>
            </div>
          </section>

          <div className="cols pf-cols">
            <AboutCard profile={profile} onProfile={onProfile} />
            <PrivateCard profile={profile} onProfile={onProfile} />
          </div>
        </>
      )}

      {file && (
        <PhotoPicker
          file={file}
          onClose={() => setFile(null)}
          onSave={async (blob) => {
            onProfile(await uploadPhoto(blob));
            setFile(null);
          }}
        />
      )}
    </>
  );
}
