import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import { makeExtensions } from "./extensions.js";
import { buildTextIndex, rangeFor } from "./textIndex.js";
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

// The Google Docs-style essay editor.
// It loads `html` once when it appears. To open a different essay, give it a new `key`.
const EssayEditor = forwardRef(function EssayEditor({ html, onLoad, onChange, onSaveShortcut, pageWidth, onPageWidth }, ref) {
  const [findOpen, setFindOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  // Keep the latest callbacks without re-creating the editor
  const callbacks = useRef({});
  callbacks.current = { onLoad, onChange };

  const editor = useEditor({
    extensions: makeExtensions(),
    content: html || "",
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
    }),
    [editor],
  );

  function handleShortcuts(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();

    // The editor picks up keyboard selection changes a moment later. Catch it up now,
    // so a shortcut pressed right after Shift+Arrow sees the newest selection.
    editor.view.domObserver?.flush?.();

    if (key === "f" && !e.shiftKey) {
      e.preventDefault();
      setFindOpen(true);
    } else if (key === "k" && !e.shiftKey) {
      e.preventDefault();
      setLinkOpen(true);
    } else if (key === "s" && !e.shiftKey) {
      e.preventDefault();
      onSaveShortcut?.();
    }
  }

  if (!editor) return null;

  return (
    <div className="ed" onKeyDownCapture={handleShortcuts}>
      <div className="ed-bar">
        <Toolbar
          editor={editor}
          onFind={() => setFindOpen((v) => !v)}
          linkOpen={linkOpen}
          setLinkOpen={setLinkOpen}
          pageWidth={pageWidth}
          onPageWidth={onPageWidth}
        />
        {findOpen && <FindReplace editor={editor} onClose={() => setFindOpen(false)} />}
      </div>

      <div className="ed-desk" onMouseDown={(e) => {
        // Clicking the gray area around the page puts the cursor at the end, like a real document app
        if (e.target === e.currentTarget) {
          e.preventDefault();
          editor.commands.focus("end");
        }
      }}>
        <div className="ed-page-wrap" style={{ maxWidth: pageWidth }}>
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
});

export default EssayEditor;
