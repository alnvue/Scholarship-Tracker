import { useEffect, useMemo, useRef, useState } from "react";
import { useEditorState } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import { EdIcon } from "./icons.jsx";
import { buildTextIndex, rangeFor } from "./textIndex.js";
import { searchKey } from "./searchHighlight.js";

// Finds every place `query` appears in the essay
function findMatches(doc, query, matchCase) {
  if (!query) return [];
  const index = buildTextIndex(doc);
  // Typing a straight quote should also find the curly ones
  const plain = (text) => {
    const straight = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    return matchCase ? straight : straight.toLowerCase();
  };
  const haystack = plain(index.text);
  const needle = plain(query);

  const found = [];
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    const range = rangeFor(index, at, at + needle.length);
    if (range) found.push(range);
    at = haystack.indexOf(needle, at + needle.length);
  }
  return found;
}

export default function FindReplace({ editor, onClose }) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [current, setCurrent] = useState(0);
  const findInput = useRef(null);

  // Re-run the search only when the essay text actually changes (a quick identity check, not a deep compare)
  const doc = useEditorState({ editor, selector: ({ editor: e }) => e.state.doc, equalityFn: (a, b) => a === b });
  const matches = useMemo(() => findMatches(doc, query, matchCase), [doc, query, matchCase]);
  const active = matches.length ? Math.min(current, matches.length - 1) : -1;

  useEffect(() => {
    findInput.current?.focus();
  }, []);

  // Paint the matches. This only adds highlighting; it doesn't change the essay.
  useEffect(() => {
    const ranges = matches.map((m, i) => ({ ...m, current: i === active }));
    editor.view.dispatch(editor.state.tr.setMeta(searchKey, ranges).setMeta("addToHistory", false));
  }, [editor, matches, active]);

  // Remove the highlighting when the find bar closes
  useEffect(
    () => () => {
      if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(searchKey, []));
    },
    [editor],
  );

  function goTo(i) {
    if (!matches.length) return;
    const next = (i + matches.length) % matches.length;
    setCurrent(next);
    const { from, to } = matches[next];
    const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)).scrollIntoView();
    editor.view.dispatch(tr);
  }

  function replaceOne() {
    if (active < 0) return;
    const { from, to } = matches[active];
    editor.view.dispatch(editor.state.tr.insertText(replacement, from, to));
  }

  function replaceAll() {
    if (!matches.length) return;
    // Work from the end backwards so earlier positions stay correct, all as one undo step
    const tr = editor.state.tr;
    for (const { from, to } of [...matches].reverse()) tr.insertText(replacement, from, to);
    editor.view.dispatch(tr);
  }

  function close() {
    onClose();
    editor.commands.focus();
  }

  return (
    <div
      className="ed-find"
      role="search"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <div className="ed-find-row">
        <input
          ref={findInput}
          className="tb-text-input"
          placeholder="Find in essay"
          aria-label="Find"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCurrent(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              goTo(e.shiftKey ? active - 1 : active + 1);
            }
          }}
        />
        <span className="ed-find-count" aria-live="polite">
          {query ? (matches.length ? `${active + 1} of ${matches.length}` : "No results") : ""}
        </span>
        <button type="button" className="tb-btn" title="Previous match (Shift+Enter)" aria-label="Previous match" disabled={!matches.length} onClick={() => goTo(active - 1)}>
          <EdIcon name="up" />
        </button>
        <button type="button" className="tb-btn" title="Next match (Enter)" aria-label="Next match" disabled={!matches.length} onClick={() => goTo(active + 1)}>
          <EdIcon name="down" />
        </button>
        <label className="ed-find-case">
          <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Match case
        </label>
        <button type="button" className="tb-btn" title="Close (Esc)" aria-label="Close find" onClick={close}>
          <EdIcon name="close" />
        </button>
      </div>
      <div className="ed-find-row">
        <input
          className="tb-text-input"
          placeholder="Replace with"
          aria-label="Replace with"
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              replaceOne();
            }
          }}
        />
        <button type="button" className="btn btn-sm" disabled={active < 0} onClick={replaceOne}>
          Replace
        </button>
        <button type="button" className="btn btn-sm" disabled={!matches.length} onClick={replaceAll}>
          Replace all
        </button>
      </div>
    </div>
  );
}
