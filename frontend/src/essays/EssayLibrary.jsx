import { useState } from "react";
import { Icon } from "../Parts.jsx";
import { wordCount } from "../textTools.js";

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function EssayRow({ essay, isOpen, onOpen, onRename, onDuplicate, onDelete }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(essay.title);

  function finishRename() {
    setRenaming(false);
    const title = name.trim();
    if (title && title !== essay.title) onRename(essay, title);
    else setName(essay.title);
  }

  return (
    <div className={`lib-row${isOpen ? " open" : ""}`}>
      <div className="row-main">
        {renaming ? (
          <input
            className="input lib-rename"
            autoFocus
            aria-label="Essay title"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={finishRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") finishRename();
              if (e.key === "Escape") {
                setName(essay.title);
                setRenaming(false);
              }
            }}
          />
        ) : (
          <button className="lib-title" onClick={() => onOpen(essay)} title="Open">
            {essay.title}
            {isOpen && <span className="badge t-info">Open</span>}
          </button>
        )}
        <div className="row-sub">
          {wordCount(essay.content)} words
          {essay.updated_at && <> · Edited {formatDate(essay.updated_at)}</>}
          {essay.themes.length > 0 && <> · {essay.themes.join(", ")}</>}
        </div>
      </div>

      <div className="lib-actions">
        <button className="btn btn-sm btn-primary" onClick={() => onOpen(essay)}>
          Open
        </button>
        <button
          className="btn btn-sm"
          onClick={() => {
            setName(essay.title);
            setRenaming(true);
          }}
        >
          Rename
        </button>
        <button className="btn btn-sm" onClick={() => onDuplicate(essay)}>
          Duplicate
        </button>
        <button className="btn btn-sm btn-danger" onClick={() => onDelete(essay)}>
          Delete
        </button>
      </div>
    </div>
  );
}

// The list of saved essays, with search, tag filter, and actions
export default function EssayLibrary({ essays, openId, onOpen, onNew, onRename, onDuplicate, onDelete }) {
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("All");

  const tags = ["All", ...new Set(essays.flatMap((e) => e.themes))];
  const activeTag = tags.includes(tag) ? tag : "All";
  const q = search.trim().toLowerCase();

  const shown = essays.filter(
    (e) =>
      (activeTag === "All" || e.themes.includes(activeTag)) &&
      (!q || e.title.toLowerCase().includes(q) || e.content.toLowerCase().includes(q)),
  );

  return (
    <div className="card lib-card">
      <div className="card-head">
        <h2 className="card-title">Your essays ({essays.length})</h2>
        <button className="btn btn-sm btn-primary" onClick={onNew}>
          <Icon name="plus" size={15} /> New essay
        </button>
      </div>

      <div className="toolbar" style={{ marginBottom: 10 }}>
        <div className="search">
          <Icon name="search" size={16} />
          <input className="input" placeholder="Search titles and text" aria-label="Search essays" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {tags.length > 1 && (
          <select className="select" value={activeTag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag">
            {tags.map((t) => (
              <option key={t} value={t}>
                {t === "All" ? "All tags" : t}
              </option>
            ))}
          </select>
        )}
      </div>

      {essays.length === 0 && <p className="muted-text">No essays yet. Click New essay to start writing.</p>}
      {essays.length > 0 && shown.length === 0 && <p className="muted-text">No essays match your search.</p>}

      {shown.map((essay) => (
        <EssayRow
          key={`${essay.id}-${essay.title}`}
          essay={essay}
          isOpen={essay.id === openId}
          onOpen={onOpen}
          onRename={onRename}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
