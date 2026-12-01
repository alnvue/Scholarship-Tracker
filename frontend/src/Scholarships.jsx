import { useState, useEffect } from "react";

const API = "http://127.0.0.1:5000/api/scholarships";

const STATUSES = ["Not Started", "In Progress", "Applied", "Submitted"];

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

function parseDate(str) {
  const [year, month, day] = str.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysFromToday(str) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(str) - today) / 86400000);
}

function plural(n) {
  return n === 1 ? "1 day" : `${n} days`;
}

function windowStatus(s) {
  if (s.open_date && daysFromToday(s.open_date) > 0) {
    return { label: `Opens in ${plural(daysFromToday(s.open_date))}`, color: "#b26a00" };
  }

  const left = daysFromToday(s.deadline);

  if (left < 0) return { label: "Closed", color: "#757575" };
  if (left === 0) return { label: "Closes today", color: "#c62828" };
  if (left <= 7) return { label: `Closes in ${plural(left)}`, color: "#d9531e" };
  return { label: `Open · closes in ${plural(left)}`, color: "#2e7d32" };
}

function winnerText(s) {
  if (!s.winner_date) return null;

  const days = daysFromToday(s.winner_date);

  if (days > 0) return `Winner announced: ${s.winner_date} (in ${plural(days)})`;
  if (days === 0) return "Winner announced: today";
  return `Winner announced: ${s.winner_date}`;
}

function sortList(list, sortBy) {
  const copy = [...list];

  if (sortBy === "deadline") copy.sort((a, b) => (a.deadline || "").localeCompare(b.deadline || ""));
  else if (sortBy === "amount") copy.sort((a, b) => (b.amount || 0) - (a.amount || 0));
  else if (sortBy === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
  else copy.sort((a, b) => b.id - a.id);

  return copy;
}

function Scholarships({ theme, ui }) {
  const [scholarships, setScholarships] = useState([]);
  const [offline, setOffline] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState("deadline");
  const [hideClosed, setHideClosed] = useState(false);

  function loadScholarships() {
    fetch(API)
      .then((response) => response.json())
      .then((data) => {
        setScholarships(data);
        setOffline(false);
      })
      .catch(() => setOffline(true));
  }

  useEffect(() => {
    loadScholarships();

    const timer = setInterval(loadScholarships, 5000);
    window.addEventListener("focus", loadScholarships);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", loadScholarships);
    };
  }, []);

  function setField(key, value) {
    setForm({ ...form, [key]: value });
  }

  function startEdit(s) {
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
    setEditingId(s.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function handleSubmit(event) {
    event.preventDefault();

    const isEditing = editingId !== null;

    fetch(isEditing ? `${API}/${editingId}` : API, {
      method: isEditing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    })
      .then((response) => response.json().then((body) => ({ ok: response.ok, body })))
      .then(({ ok, body }) => {
        if (!ok) {
          alert(body.error || "Could not save the scholarship.");
          return;
        }

        cancelEdit();
        loadScholarships();
      })
      .catch(() => alert("Can't reach Flask. Is python app.py running?"));
  }

  function changeStatus(id, newStatus) {
    fetch(`${API}/${id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    }).then(() => loadScholarships());
  }

  function deleteScholarship(id, scholarshipName) {
    if (!window.confirm(`Delete "${scholarshipName}"?`)) return;

    if (editingId === id) cancelEdit();
    fetch(`${API}/${id}`, { method: "DELETE" }).then(() => loadScholarships());
  }

  const text = search.trim().toLowerCase();

  const filtered = scholarships.filter((s) => {
    const left = daysFromToday(s.deadline);

    if (hideClosed && left < 0) return false;
    if (filter === "closing" && !(left >= 0 && left <= 7)) return false;
    if (STATUSES.includes(filter) && s.status !== filter) return false;

    if (text) {
      const haystack = `${s.name} ${s.provider || ""} ${s.requirements || ""}`.toLowerCase();
      if (!haystack.includes(text)) return false;
    }

    return true;
  });

  const visible = sortList(filtered, sortBy);

  const controlStyle = { ...ui.input, width: "auto", marginBottom: 0 };
  const controlStyle = { ...ui.input, width: "auto", marginBottom: 0 };
  const linkButton = { ...ui.small, display: "inline-block", textDecoration: "none" };

  return (
    <div>
      {offline && (
        <div style={{ background: "#c62828", color: "#ffffff", padding: 12, marginBottom: 16, borderRadius: 6 }}>
          Can't reach Flask. Start it with: python app.py
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ marginBottom: 30 }}>
        <h2 style={{ fontSize: "1.3em", marginTop: 0 }}>
          {editingId !== null ? "Edit scholarship" : "Add a scholarship"}
        </h2>

        <input style={ui.input} placeholder="Scholarship name" value={form.name} onChange={(e) => setField("name", e.target.value)} required />
        <input style={ui.input} placeholder="Provider / company (e.g. Mensa Foundation)" value={form.provider} onChange={(e) => setField("provider", e.target.value)} />
        <input style={ui.input} type="number" placeholder="Amount ($)" value={form.amount} onChange={(e) => setField("amount", e.target.value)} required />

        <label style={ui.label}>Application opens (optional)</label>
        <input style={ui.input} type="date" value={form.open_date} onChange={(e) => setField("open_date", e.target.value)} />

        <label style={ui.label}>Application deadline (closes)</label>
        <input style={ui.input} type="date" value={form.deadline} onChange={(e) => setField("deadline", e.target.value)} required />

        <label style={ui.label}>Winner announced (optional)</label>
        <input style={ui.input} type="date" value={form.winner_date} onChange={(e) => setField("winner_date", e.target.value)} />

        <input style={ui.input} type="url" placeholder="Official link (https://...)" value={form.link} onChange={(e) => setField("link", e.target.value)} />
        <input style={ui.input} placeholder="Short description (your own words)" value={form.description} onChange={(e) => setField("description", e.target.value)} />
        <input style={ui.input} placeholder="Requirements" value={form.requirements} onChange={(e) => setField("requirements", e.target.value)} />

        <button type="submit" style={ui.primary}>
          {editingId !== null ? "Save changes" : "Add scholarship"}
        </button>
        {editingId !== null && (
          <button type="button" onClick={cancelEdit} style={{ ...ui.small, marginLeft: 8, padding: "8px 16px" }}>
            Cancel
          </button>
        )}
      </form>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <input
          style={{ ...controlStyle, flex: 1, minWidth: 140 }}
          placeholder="Search name, provider, requirements"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select style={controlStyle} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="closing">Closing within 7 days</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
        <select style={controlStyle} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="deadline">Sort: deadline (soonest)</option>
          <option value="amount">Sort: amount (highest)</option>
          <option value="name">Sort: name (A to Z)</option>
          <option value="newest">Sort: newest added</option>
        </select>
        <label>
          <input type="checkbox" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} /> Hide closed
        </label>
      </div>

      <div style={{ ...ui.card, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span>Add all open deadlines to a calendar:</span>
        <a href={`${API.replace("/scholarships", "")}/calendar.ics?mode=alarms`} style={linkButton}>
          Apple / Outlook
        </a>
        <a href={`${API.replace("/scholarships", "")}/calendar.ics?mode=events`} style={linkButton}>
          Google
        </a>
      </div>

      <div style={{ ...ui.card, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span>Add all open deadlines to a calendar:</span>
        <a href={'${API.replace("/scholarships", "")}/calendar.ics?mode=alarms'} style={linkButton}>
          Apple / Outlook
        </a>
        <a href={'${API.replace("/scholarships", "")}/calendar.ics?mode=events'} style={linkButton}>
          Google
        </a>
      </div>

      {!offline && scholarships.length === 0 && <p>No scholarships yet.</p>}
      {scholarships.length > 0 && (
        <p style={{ fontSize: "0.85em", opacity: 0.8 }}>
          Showing {visible.length} of {scholarships.length}
        </p>
      )}
      {scholarships.length > 0 && visible.length === 0 && <p>Nothing matches your search or filters.</p>}

      {visible.map((s) => {
        const status = windowStatus(s);
        const winner = winnerText(s);

        return (
          <div
            key={s.id}
            style={{ ...ui.card, border: `1px solid ${s.id === editingId ? theme.accent : theme.border}` }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <h3 style={{ marginTop: 0 }}>{s.name}</h3>
              <span
                style={{
                  background: status.color,
                  color: "#ffffff",
                  fontSize: "0.75em",
                  padding: "3px 10px",
                  borderRadius: 999,
                  whiteSpace: "nowrap",
                }}
              >
                {status.label}
              </span>
            </div>

            {s.provider && <p>Provider: {s.provider}</p>}
            {s.description && <p>{s.description}</p>}
            <p>Amount: ${s.amount}</p>

            {s.open_date && <p>Opens: {s.open_date}</p>}
            <p>Deadline: {s.deadline}</p>
            {winner && <p>{winner}</p>}

            <p>Requirements: {s.requirements}</p>
            {s.link && s.link.startsWith("http") && (
              <p>
                <a href={s.link} target="_blank" rel="noopener noreferrer" style={{ color: theme.accent }}>
                  Official page
                </a>
              </p>
            )}
            <p>
              Status:{" "}
              <select
                value={s.status}
                onChange={(e) => changeStatus(s.id, e.target.value)}
                style={{ ...ui.small, padding: 4 }}
              >
                {STATUSES.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
            </p>
            {s.submitted_date && <p>Submitted on: {s.submitted_date}</p>}

            <p style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "0 0 12px" }}>
              <span>Add deadline to calendar:</span>
              <a href={`${API}/${s.id}/calendar.ics?mode=alarms`} style={linkButton}>
                Apple / Outlook
              </a>
              <a href={`${API}/${s.id}/calendar.ics?mode=events`} style={linkButton}>
                Google
              </a>
            </p>

            <p style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "0 0 12px" }}>
              <span>Add deadline to calendar:</span>
              <a href={`${API}/${s.id}/calendar.ics?mode=alarms`} style={linkButton}>
                Apple / Outlook
              </a>
              <a href={`${API}/${s.id}/calendar.ics?mode=events`} style={linkButton}>
                Google
              </a>
              <a href={'${API}/${s.id}/calendar.ics?mode=events'} style={linkButton}>
              Google
              </a>
            </p>

            <button onClick={() => startEdit(s)} style={ui.small}>
              Edit
            </button>{" "}
            <button onClick={() => deleteScholarship(s.id, s.name)} style={{ ...ui.small, color: "#c62828" }}>
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default Scholarships;