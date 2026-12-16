import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../Parts.jsx";
import { MY_STATUSES, formatDate, statusTone } from "../scholarshipUtils.js";
import { EMPTY_FILTERS, matches, sortItems, sponsorOf } from "./filters.js";

// The search box in the top bar. It looks through My Scholarships and the Scholarship Database at once.
export default function GlobalSearch({ items, onOpen, onSearchPage }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const box = useRef(null);
  const input = useRef(null);
  const query = useDeferredValue(q.trim());

  const results = useMemo(() => {
    if (!query) return [];
    const f = { ...EMPTY_FILTERS, q: query };
    const found = sortItems(items.filter((s) => matches(s, f)), "deadline");
    // Each scholarship is listed once: submitted and awarded ones under My Scholarships, the rest under the database
    const group = (kind, list) =>
      list.slice(0, 5).map((s) => ({ kind, id: s.id, title: s.name, sub: sponsorOf(s), badge: s.status, tone: statusTone(s.status), date: s.deadline }));
    return [
      ...group("mine", found.filter((s) => MY_STATUSES.includes(s.status))),
      ...group("database", found.filter((s) => !MY_STATUSES.includes(s.status))),
    ];
  }, [items, query]);

  // "/" jumps to the search box from anywhere, like many apps
  useEffect(() => {
    function onKey(e) {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(r) {
    onOpen(r.kind, r.id);
    setOpen(false);
    setQ("");
    input.current?.blur();
  }

  const showList = open && q.trim() !== "";

  return (
    <div className="gsearch" ref={box} onBlur={(e) => !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <Icon name="search" size={16} />
      <input
        ref={input}
        className="input"
        type="search"
        placeholder="Search all scholarships  ( / )"
        aria-label="Search My Scholarships and the Scholarship Database"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => Math.min(h + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter" && results[highlight]) {
            e.preventDefault();
            choose(results[highlight]);
          } else if (e.key === "Escape") {
            setOpen(false);
            input.current?.blur();
          }
        }}
      />

      {showList && (
        <div className="gsearch-pop" role="listbox">
          {results.length === 0 && <p className="muted-text" style={{ margin: 10 }}>No scholarships match "{q.trim()}".</p>}
          {["mine", "database"].map((kind) => {
            const group = results.filter((r) => r.kind === kind);
            if (!group.length) return null;
            return (
              <div key={kind}>
                <div className="gsearch-group">{kind === "mine" ? "My Scholarships" : "Scholarship Database"}</div>
                {group.map((r) => {
                  const index = results.indexOf(r);
                  return (
                    <button
                      key={`${r.kind}-${r.id}`}
                      type="button"
                      role="option"
                      aria-selected={index === highlight}
                      className={`gsearch-item${index === highlight ? " active" : ""}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(r)}
                      onMouseEnter={() => setHighlight(index)}
                    >
                      <span className="gsearch-text">
                        <span className="row-title">{r.title}</span>
                        <span className="row-sub">
                          {r.sub || "Sponsor not added"}
                          {r.date && <> · Due {formatDate(r.date)}</>}
                        </span>
                      </span>
                      <span className={`badge t-${r.tone}`}>{r.badge}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div className="gsearch-foot">
            <button type="button" className="link-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => { onSearchPage("mine", q.trim()); setOpen(false); }}>
              Search My Scholarships
            </button>
            <button type="button" className="link-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => { onSearchPage("scholarships", q.trim()); setOpen(false); }}>
              Search the database
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
