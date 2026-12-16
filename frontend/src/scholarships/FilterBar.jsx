import { useId, useMemo, useState } from "react";
import { Icon } from "../Parts.jsx";
import { STATUSES, loadSetting, saveSetting } from "../scholarshipUtils.js";
import {
  EMPTY_FILTERS,
  EDUCATION_LEVELS,
  CITIZENSHIP_OPTIONS,
  AWARD_TYPES,
  DEADLINE_OPTIONS,
  AMOUNT_OPTIONS,
  SORTS,
  activeFilters,
  knownValues,
  suggestionsFor,
} from "./filters.js";

// The search box, with a list of suggestions that can be picked with the mouse or arrow keys
function SearchBox({ value, onChange, items, placeholder }) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const listId = useId();
  const suggestions = useMemo(() => suggestionsFor(items, value), [items, value]);
  const showList = open && suggestions.length > 0;

  function pick(text) {
    onChange(text);
    setOpen(false);
    setHighlight(-1);
  }

  return (
    <div className="search fb-search">
      <Icon name="search" size={16} />
      <input
        className="input"
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={highlight >= 0 ? `${listId}-${highlight}` : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHighlight(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => (h + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => (h <= 0 ? suggestions.length - 1 : h - 1));
          } else if (e.key === "Enter" && highlight >= 0) {
            e.preventDefault();
            pick(suggestions[highlight].value);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul className="fb-suggest" role="listbox" id={listId}>
          {suggestions.map((sug, i) => (
            <li
              key={`${sug.kind}-${sug.value}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              className={i === highlight ? "active" : ""}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the box
                pick(sug.value);
              }}
            >
              <span className="fb-suggest-value">{sug.value}</span>
              <span className="fb-suggest-kind">{sug.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextFilter({ label, value, onChange, placeholder, suggestions }) {
  const listId = useId();
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input className="input" list={listId} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <datalist id={listId}>
        {suggestions.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </label>
  );
}

// scope is "tracker" (your scholarships) or "catalog" (listings)
export default function FilterBar({ scope, items, filters, setFilters, sortBy, setSortBy, placeholder, statuses = STATUSES }) {
  const storageKey = `filtersOpen-${scope}`;
  const [panelOpen, setPanelOpen] = useState(() => loadSetting(storageKey, "closed") === "open");
  const chips = activeFilters(filters);
  const panelCount = chips.filter((c) => c.key !== "q").length;

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const majors = useMemo(() => knownValues(items, "majors"), [items]);
  const locations = useMemo(() => knownValues(items, "location"), [items]);

  function togglePanel() {
    setPanelOpen((open) => {
      saveSetting(storageKey, open ? "closed" : "open");
      return !open;
    });
  }

  return (
    <div className="filterbar">
      <div className="fb-row">
        <SearchBox value={filters.q} onChange={(v) => set("q", v)} items={items} placeholder={placeholder} />
        <button type="button" className={`btn${panelOpen ? " active" : ""}`} onClick={togglePanel} aria-expanded={panelOpen}>
          <Icon name="filter" size={15} /> Filters{panelCount > 0 && <span className="fb-count">{panelCount}</span>}
        </button>
        <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort by">
          {SORTS.map(([v, label]) => (
            <option key={v} value={v}>
              Sort: {label}
            </option>
          ))}
        </select>
      </div>

      {panelOpen && (
        <div className="fb-panel">
          {scope === "tracker" && (
            <Select label="Application status" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Any status"], ...statuses.map((s) => [s, s])]} />
          )}
          {scope === "catalog" && (
            <>
              <Select
                label="In my tracker"
                value={filters.saved}
                onChange={(v) => set("saved", v)}
                options={[["", "Either"], ["saved", "Saved to my tracker"], ["not", "Not saved yet"]]}
              />
              <Select
                label="Researched"
                value={filters.researched}
                onChange={(v) => set("researched", v)}
                options={[["", "Either"], ["yes", "Researched"], ["no", "Not researched"]]}
              />
            </>
          )}
          <Select label="Deadline" value={filters.deadline} onChange={(v) => set("deadline", v)} options={DEADLINE_OPTIONS} />
          <Select label="Award amount" value={filters.minAmount} onChange={(v) => set("minAmount", v)} options={AMOUNT_OPTIONS} />
          <Select label="Award type" value={filters.awardType} onChange={(v) => set("awardType", v)} options={[["", "Any type"], ...AWARD_TYPES.map((t) => [t, t])]} />
          <TextFilter label="Major or field of study" value={filters.major} onChange={(v) => set("major", v)} placeholder="e.g. Nursing" suggestions={majors} />
          <TextFilter label="Location" value={filters.location} onChange={(v) => set("location", v)} placeholder="e.g. Texas" suggestions={locations} />
          <Select label="Education level" value={filters.level} onChange={(v) => set("level", v)} options={[["", "Any level"], ...EDUCATION_LEVELS.map((l) => [l, l])]} />
          <Select
            label="Citizenship / residency"
            value={filters.citizenship}
            onChange={(v) => set("citizenship", v)}
            options={[["", "Any"], ...CITIZENSHIP_OPTIONS.filter((c) => c !== "Open to all").map((c) => [c, c])]}
          />
          <label className="field">
            <span className="field-label">My GPA</span>
            <input
              className="input"
              type="number"
              min="0"
              max="5"
              step="0.01"
              placeholder="e.g. 3.4"
              value={filters.gpa}
              onChange={(e) => set("gpa", e.target.value)}
            />
          </label>
          <p className="fb-note">Major, location, level, and citizenship filters also show scholarships that are open to everyone.</p>
        </div>
      )}

      {chips.length > 0 && (
        <div className="fb-chips" aria-label="Active filters">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="fb-chip"
              onClick={() => set(chip.key, EMPTY_FILTERS[chip.key])}
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label} <Icon name="x" size={12} />
            </button>
          ))}
          <button type="button" className="fb-clear" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
