import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import { makeExtensions } from "./extensions.js";
import { buildTextIndex, rangeFor } from "./textIndex.js";
import { PAGE_GAP, PAGE_MARGIN } from "./options.js";
import { listFootnotes } from "./footnote.js";
import { FootnoteText, PageNumbers } from "./PageExtras.jsx";
import { ShortcutHelp } from "./ToolMenus.jsx";
import { applyFormat, readFormat } from "./textCommands.js";
import { pagePitch } from "./pagination.js";
import Toolbar from "./Toolbar.jsx";
import FindReplace from "./FindReplace.jsx";
import "./editor.css";

// What the rest of the app gets from the editor: the HTML to save, and plain text for counts and checks
function snapshot(editor) {
  return {
    html: editor.isEmpty ? "" : editor.getHTML(),
    text: buildTextIndex(editor.state.doc).text,
  };
}

const ZOOM_KEY = "essayZoom";

function loadZoom() {
  try {
    const saved = Number(localStorage.getItem(ZOOM_KEY));
    return saved >= 0.25 && saved <= 3 ? saved : 1;
  } catch {
    return 1;
  }
}

// The Google Docs-style essay editor.
// It loads `html` once when it appears. To open a different essay, give it a new `key`.
const EssayEditor = forwardRef(function EssayEditor(
  { html, onLoad, onChange, onSaveShortcut, onPrint, paper, onPaper, onPages, pageNumbers, onPageNumbers },
  ref,
) {
  const [findOpen, setFindOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [countOpen, setCountOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [zoom, setZoom] = useState(loadZoom);
  const [painted, setPainted] = useState(null); // formatting picked up by the paint format button
  const desk = useRef(null);

  // Keep the latest callbacks without re-creating the editor
  const callbacks = useRef({});
  callbacks.current = { onLoad, onChange, onPages };

  const [layout, setLayout] = useState({ pages: 1, notes: [], rules: [], font: undefined });
  const { pages, notes, rules, font } = layout;
  const wrap = useRef(null);
  const noteInputs = useRef([]); // the text box of each footnote
  const noteToOpen = useRef(null); // a new footnote waiting to appear on its page
  const live = useRef({});
  live.current = { paper, pages };

  const editor = useEditor({
    extensions: makeExtensions({
      pages: {
        getPaper: () => live.current.paper,
        onLayout: (next) => {
          setLayout(next);
          callbacks.current.onPages?.(next.pages);
        },
      },
      onOpenNote: (index) => noteInputs.current[index]?.focus(),
    }),
    content: html || "",
    parseOptions: { preserveWhitespace: "full" }, // keep tabs and double spaces when an essay is reopened
    immediatelyRender: true,
    shouldRerenderOnTransaction: false, // the toolbar listens for changes itself, so typing stays fast
    editorProps: {
      attributes: { class: "essay-page", spellcheck: "true", "aria-label": "Essay text", "aria-multiline": "true" },
    },
    onCreate: ({ editor }) => callbacks.current.onLoad?.(snapshot(editor)),
    onUpdate: ({ editor }) => callbacks.current.onChange?.(snapshot(editor)),
  });

  // Lets the writing check fix and show problems, using plain-text character numbers
  useImperativeHandle(
    ref,
    () => ({
      replaceRanges(issues) {
        const index = buildTextIndex(editor.state.doc);
        const tr = editor.state.tr;
        // Sorted from the end backwards, so each fix leaves earlier positions unchanged
        const sorted = [...issues].sort((a, b) => b.start - a.start);
        for (const issue of sorted) {
          const r = rangeFor(index, issue.start, issue.end);
          if (r) tr.insertText(issue.replacement, r.from, r.to);
        }
        if (tr.docChanged) editor.view.dispatch(tr);
      },
      selectRange(start, end) {
        const r = rangeFor(buildTextIndex(editor.state.doc), start, end);
        if (!r) return;
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, r.from, r.to)).scrollIntoView());
        editor.commands.focus();
      },
      focus() {
        editor.commands.focus();
      },
      // What the Download menu needs to draw the essay
      getPages() {
        return { root: wrap.current, paper: live.current.paper, count: live.current.pages };
      },
    }),
    [editor],
  );

  // ----- Footnotes -----

  // Once a new footnote has been placed on its page, start typing in it
  useEffect(() => {
    const input = noteInputs.current[noteToOpen.current];
    if (noteToOpen.current === null || !input) return;
    noteToOpen.current = null;
    input.focus();
  }, [notes]);

  function addFootnote() {
    const { $to, to: at } = editor.state.selection;
    if (!$to.parent.isTextblock) return;
    const index = listFootnotes(editor.state.doc).filter((f) => f.pos < at).length;

    // Keep the font, size, and style of the text around it, so typing after the footnote matches
    const marks = (editor.state.storedMarks || $to.marks()).filter((m) => m.type.name !== "link");
    const node = editor.schema.nodes.footnote.create({ text: "" }, null, marks);
    noteToOpen.current = index;
    editor.view.dispatch(editor.state.tr.insert(at, node));
  }

  function changeFootnote(index, text) {
    const note = listFootnotes(editor.state.doc)[index];
    if (note) editor.view.dispatch(editor.state.tr.setNodeMarkup(note.pos, null, { text }));
  }

  // Back to the essay, right after the footnote's number
  function leaveFootnote(index) {
    const note = listFootnotes(editor.state.doc)[index];
    if (note)
      editor
        .chain()
        .setTextSelection(note.pos + 1)
        .focus()
        .run();
  }

  function removeFootnote(index) {
    const note = listFootnotes(editor.state.doc)[index];
    if (note)
      editor
        .chain()
        .deleteRange({ from: note.pos, to: note.pos + 1 })
        .setTextSelection(note.pos)
        .focus()
        .run();
  }

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    editor?.commands.focus();
  }, [editor]);

  // ----- Zoom and paint format -----

  function changeZoom(value) {
    setZoom(value);
    try {
      localStorage.setItem(ZOOM_KEY, String(value));
    } catch {
      // storage unavailable, ignore
    }
  }

  function fitWidth() {
    const room = desk.current.clientWidth - 32;
    changeZoom(Math.min(2, Math.max(0.25, Math.floor((room / paper.width) * 100) / 100)));
  }

  function paintSelection() {
    if (!painted) return;
    // The editor learns about the new selection just after the mouse button comes up
    setTimeout(() => {
      applyFormat(editor, painted);
      setPainted(null);
    }, 0);
  }

  // ----- Shortcuts that open something. They work anywhere on the essay page, not just in the text. -----

  const shortcuts = useRef(null);
  shortcuts.current = handleShortcuts;
  useEffect(() => {
    const listen = (e) => {
      if (wrap.current?.offsetWidth) shortcuts.current(e); // skip while the essay is hidden
    };
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, []);

  function handleShortcuts(e) {
    if (e.key === "Escape" && painted) setPainted(null);
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();

    if (e.altKey) {
      if (e.code === "KeyF" && editor.isFocused) {
        e.preventDefault();
        addFootnote();
      }
      return;
    }

    // The editor picks up keyboard selection changes a moment later. Catch it up now,
    // so a shortcut pressed right after Shift+Arrow sees the newest selection.
    editor.view.domObserver?.flush?.();

    if ((key === "f" || key === "h") && !e.shiftKey) {
      e.preventDefault();
      setFindOpen(true);
    } else if (key === "p" && !e.shiftKey) {
      e.preventDefault();
      onPrint?.();
    } else if (key === "c" && e.shiftKey) {
      e.preventDefault();
      setCountOpen((v) => !v);
    } else if (key === "/") {
      e.preventDefault();
      e.stopPropagation(); // "/" alone opens the app's search box
      setHelpOpen((v) => !v);
    } else if (key === "k" && !e.shiftKey && editor.isFocused) {
      e.preventDefault();
      setLinkOpen(true);
    } else if (key === "s" && !e.shiftKey) {
      e.preventDefault();
      onSaveShortcut?.();
    }
  }

  if (!editor) return null;

  return (
    <div className={`ed${painted ? " painting" : ""}`}>
      <div className="ed-bar">
        <Toolbar
          editor={editor}
          onFind={() => setFindOpen((v) => !v)}
          linkOpen={linkOpen}
          setLinkOpen={setLinkOpen}
          paper={paper}
          onPaper={onPaper}
          wrap={wrap}
          pages={pages}
          pageNumbers={pageNumbers}
          onPageNumbers={onPageNumbers}
          onFootnote={addFootnote}
          onPrint={onPrint}
          painting={!!painted}
          onPaint={() => setPainted(painted ? null : readFormat(editor))}
          zoom={zoom}
          onZoom={changeZoom}
          onFit={fitWidth}
          countOpen={countOpen}
          setCountOpen={setCountOpen}
          onHelp={() => setHelpOpen(true)}
        />
        {findOpen && <FindReplace editor={editor} onClose={() => setFindOpen(false)} />}
      </div>

      <div
        className="ed-desk"
        ref={desk}
        onMouseDown={(e) => {
          // Clicking the gray area around the page puts the cursor at the end, like a real document app
          if (e.target === e.currentTarget) {
            e.preventDefault();
            editor.commands.focus("end");
          }
        }}
      >
        <div className="ed-zoom" style={{ width: paper.width * zoom, height: (pages * pagePitch(paper) - PAGE_GAP) * zoom }}>
          <div
            className="ed-page-wrap"
            ref={wrap}
            onMouseUp={paintSelection}
            style={{
              width: paper.width,
              height: pages * pagePitch(paper) - PAGE_GAP,
              transform: zoom === 1 ? undefined : `scale(${zoom})`,
              "--page-margin": `${PAGE_MARGIN}px`,
            }}
          >
            {/* The sheets of paper, behind the text */}
            {Array.from({ length: pages }, (_, i) => (
              <div key={i} className="ed-sheet" style={{ top: i * pagePitch(paper), height: paper.height }} aria-hidden="true" />
            ))}

            <EditorContent editor={editor} className="ed-text" />

            {/* Covers the space between two pages, so a text selection doesn't show there */}
            {Array.from({ length: pages - 1 }, (_, i) => (
              <div
                key={i}
                className="ed-page-edge"
                style={{ top: (i + 1) * pagePitch(paper) - PAGE_GAP - PAGE_MARGIN + 8, height: PAGE_GAP + 2 * PAGE_MARGIN - 16 }}
                aria-hidden="true"
              >
                <div className="ed-page-gap" style={{ top: PAGE_MARGIN - 8, height: PAGE_GAP }} />
              </div>
            ))}

            <PageNumbers settings={pageNumbers} pages={pages} paper={paper} font={font} />

            {rules.map((top, i) => (
              <div key={i} className="ed-note-rule" style={{ top }} />
            ))}
            {notes.map((note) => (
              <FootnoteText
                key={note.index}
                note={note}
                font={font}
                inputs={noteInputs}
                onText={changeFootnote}
                onDone={leaveFootnote}
                onRemove={removeFootnote}
              />
            ))}
          </div>
        </div>
      </div>

      {helpOpen && <ShortcutHelp onClose={closeHelp} />}
    </div>
  );
});

export default EssayEditor;
