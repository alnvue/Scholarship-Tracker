import { useEffect, useRef, useState } from "react";
import { Dropdown, MenuItem } from "./Dropdown.jsx";
import { EdIcon } from "./icons.jsx";
import { NUMBER_FORMATS, NUMBER_POSITIONS, PAGE_NUMBER_EDGE, PREFIX_LENGTH } from "./options.js";
import { pagePitch } from "./pagination.js";

// The parts of a page that aren't the essay text: footnotes, page numbers, and "Page 2 of 5"

const DEFAULT_NUMBERS = { position: "top-right", format: "number", first: true, prefix: "" };

// `prefix` is optional text before the number, such as the last name in MLA format: "Vue 2"
function numberText({ format, prefix }, page, total) {
  let number = String(page);
  if (format === "page") number = `Page ${page}`;
  if (format === "page-of") number = `Page ${page} of ${total}`;
  return `${prefix || ""} ${number}`.trim();
}

// The page number printed on each sheet
export function PageNumbers({ settings, pages, paper, font }) {
  if (!settings) return null;
  const [edge, side] = settings.position.split("-");

  return Array.from({ length: pages }, (_, i) => {
    if (i === 0 && !settings.first) return null;
    const top = i * pagePitch(paper);
    const place = edge === "top" ? { top: top + PAGE_NUMBER_EDGE } : { top: top + paper.height - PAGE_NUMBER_EDGE - 20 };
    return (
      <div key={i} className="ed-page-number" style={{ ...place, textAlign: side, fontFamily: font }}>
        {numberText(settings, i + 1, pages)}
      </div>
    );
  });
}

// Toolbar menu for page numbers
export function PageNumberMenu({ settings, onChange }) {
  const current = settings || DEFAULT_NUMBERS;
  const set = (fields) => onChange({ ...current, ...fields });

  return (
    <Dropdown
      title="Page numbers"
      align="right"
      width={230}
      label={
        <span className="tb-label">
          <EdIcon name="pageNumber" size={14} /> Page numbers
        </span>
      }
    >
      {(close) => (
        <>
          <MenuItem
            active={!settings}
            onPick={() => {
              onChange(null);
              close();
            }}
          >
            No page numbers
          </MenuItem>

          <label className="pn-text">
            <span>Text before the number</span>
            <input
              className="tb-text-input"
              value={settings?.prefix || ""}
              maxLength={PREFIX_LENGTH}
              placeholder="Last name (MLA)"
              onChange={(e) => {
                // Clearing a box that was never used shouldn't turn page numbers on
                if (settings || e.target.value.trim()) set({ prefix: e.target.value });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  close();
                }
              }}
            />
          </label>

          <div className="tb-menu-label">Position</div>
          <div className="pn-grid">
            {NUMBER_POSITIONS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`pn-spot${settings?.position === p.key ? " active" : ""}`}
                title={p.label}
                aria-label={p.label}
                aria-pressed={settings?.position === p.key}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => set({ position: p.key })}
              >
                <span className={`pn-dot pn-${p.key}`}>1</span>
              </button>
            ))}
          </div>

          <div className="tb-menu-label">Style</div>
          {NUMBER_FORMATS.map((format) => (
            <MenuItem key={format} active={settings?.format === format} onPick={() => set({ format })}>
              {numberText({ format, prefix: settings?.prefix }, 1, 5)}
            </MenuItem>
          ))}

          <label className="pn-first">
            <input type="checkbox" checked={current.first} onChange={(e) => set({ first: e.target.checked })} />
            Show on the first page
          </label>
        </>
      )}
    </Dropdown>
  );
}

// "Page 2 of 5" in the toolbar: the page in the middle of the screen
export function PageIndicator({ wrap, pages, paper }) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    let frame = 0;
    function read() {
      frame = 0;
      const box = wrap.current?.getBoundingClientRect();
      if (!box?.height) return; // hidden
      const middle = ((window.innerHeight / 2 - box.top) * wrap.current.offsetHeight) / box.height; // undo the zoom
      setPage(Math.min(pages, Math.max(1, Math.floor(middle / pagePitch(paper)) + 1)));
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };

    schedule();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [wrap, pages, paper]);

  return (
    <span className="ed-page-indicator">
      Page {Math.min(page, pages)} of {pages}
    </span>
  );
}

// One footnote at the bottom of a page. The visible text is a plain block, with a see-through text
// box on top for typing, so the note grows as you type and downloads can read it.
export function FootnoteText({ note, font, inputs, onText, onDone, onRemove }) {
  const [text, setText] = useState(note.text);
  const input = useRef(null);

  useEffect(() => {
    if (document.activeElement !== input.current) setText(note.text);
  }, [note.text]);

  return (
    <div className="ed-note" style={{ top: note.top, fontFamily: font }}>
      <span className="ed-note-number">{note.index + 1}</span>
      <div className="ed-note-body">
        <div className="ed-note-text" aria-hidden="true">
          {text + "​"}
        </div>
        <textarea
          ref={(el) => {
            input.current = el;
            inputs.current[note.index] = el;
          }}
          value={text}
          rows={1}
          placeholder="Type your footnote"
          aria-label={`Footnote ${note.index + 1}`}
          onChange={(e) => {
            setText(e.target.value);
            onText(note.index, e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey)) {
              e.preventDefault();
              onDone(note.index);
            }
          }}
        />
      </div>
      <button type="button" className="ed-note-remove" title="Delete this footnote" aria-label={`Delete footnote ${note.index + 1}`} onClick={() => onRemove(note.index)}>
        <EdIcon name="close" size={12} />
      </button>
    </div>
  );
}
