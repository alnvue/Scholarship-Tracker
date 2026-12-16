import { useEffect, useRef } from "react";
import { useEditorState } from "@tiptap/react";
import { sentenceCount, wordCount } from "../textTools.js";
import { Dropdown, MenuItem, keepSelection } from "./Dropdown.jsx";
import { EdIcon } from "./icons.jsx";
import { SHORTCUTS, SPECIAL_CHARACTERS, ZOOMS } from "./options.js";
import { CASES } from "./textCommands.js";
import { buildTextIndex } from "./textIndex.js";

const Keys = ({ children }) => <span className="tb-keys">{children}</span>;

// More text styles: superscript, subscript, quotes, and changing capital letters
export function TextMenu({ editor, s }) {
  return (
    <Dropdown title="More text formatting" label={<span className="tb-case">Aa</span>} width={230}>
      {(close) => {
        const pick = (fn) => () => {
          fn(editor.chain().focus()).run();
          close();
        };
        return (
          <>
            <MenuItem active={s.superscript} onPick={pick((c) => c.toggleMark("superscript"))}>
              Superscript <Keys>Ctrl+.</Keys>
            </MenuItem>
            <MenuItem active={s.subscript} onPick={pick((c) => c.toggleMark("subscript"))}>
              Subscript <Keys>Ctrl+,</Keys>
            </MenuItem>
            <MenuItem active={s.blockquote} onPick={pick((c) => c.toggleBlockquote())}>
              Block quote <Keys>Ctrl+Shift+B</Keys>
            </MenuItem>
            <div className="tb-menu-label">Change case</div>
            {CASES.map((c) => (
              <MenuItem key={c.key} onPick={pick((chain) => chain.changeCase(c.key))}>
                {c.label}
              </MenuItem>
            ))}
          </>
        );
      }}
    </Dropdown>
  );
}

export function InsertMenu({ editor, onFootnote }) {
  return (
    <Dropdown
      title="Insert"
      width={250}
      label={
        <span className="tb-label">
          <EdIcon name="plus" size={14} /> Insert
        </span>
      }
    >
      {(close) => {
        const pick = (fn) => () => {
          fn();
          close();
        };
        return (
          <>
            <MenuItem onPick={pick(onFootnote)}>
              Footnote <Keys>Ctrl+Alt+F</Keys>
            </MenuItem>
            <MenuItem onPick={pick(() => editor.chain().focus().insertPageBreak().run())}>
              Page break <Keys>Ctrl+Enter</Keys>
            </MenuItem>
            <MenuItem onPick={pick(() => editor.chain().focus().setHorizontalRule().run())}>Horizontal line</MenuItem>
            <MenuItem onPick={pick(() => editor.chain().focus().insertDate().run())}>
              Today's date <Keys>Alt+Shift+D</Keys>
            </MenuItem>
            <div className="tb-menu-label">Special characters</div>
            <div className="tb-characters">
              {SPECIAL_CHARACTERS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Insert ${c}`}
                  onMouseDown={keepSelection}
                  onClick={pick(() => editor.chain().focus().insertContent({ type: "text", text: c, marks: editor.state.selection.$from.marks().map((m) => m.toJSON()) }).run())}
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        );
      }}
    </Dropdown>
  );
}

// "340 words" in the toolbar, or "12 of 340 words" with text selected
export function WordCount({ editor, pages, open, setOpen }) {
  const doc = useEditorState({ editor, selector: ({ editor: e }) => e.state.doc, equalityFn: (a, b) => a === b });
  const picked = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const { from, to, empty } = e.state.selection;
      return empty ? "" : e.state.doc.textBetween(from, to, "\n", " ");
    },
  });
  const { text } = buildTextIndex(doc);
  const total = wordCount(text);
  const chosen = picked.trim() ? wordCount(picked) : null;

  const row = (label, count) => (
    <div className="wc-row">
      <span>{label}</span>
      <b>{picked.trim() ? `${count(picked)} of ${count(text)}` : count(text)}</b>
    </div>
  );

  return (
    <Dropdown
      title="Word count (Ctrl+Shift+C)"
      align="right"
      width={300}
      open={open}
      onOpenChange={setOpen}
      label={
        <span className="tb-label tb-count">
          {chosen === null ? total : `${chosen} of ${total}`} {total === 1 ? "word" : "words"}
        </span>
      }
    >
      <div className="wc-panel">
        <div className="wc-row">
          <span>Pages</span>
          <b>{pages}</b>
        </div>
        {row("Words", wordCount)}
        {row("Characters", (t) => t.replace(/\n/g, "").length)}
        {row("Characters without spaces", (t) => t.replace(/\s/g, "").length)}
        {row("Sentences", sentenceCount)}
      </div>
    </Dropdown>
  );
}

export function ZoomMenu({ zoom, onZoom, onFit }) {
  return (
    <Dropdown title="Zoom" align="right" width={110} label={<span className="tb-label tb-count">{Math.round(zoom * 100)}%</span>}>
      {(close) => (
        <>
          <MenuItem
            onPick={() => {
              onFit();
              close();
            }}
          >
            Fit width
          </MenuItem>
          {ZOOMS.map((z) => (
            <MenuItem
              key={z}
              active={z === zoom}
              onPick={() => {
                onZoom(z);
                close();
              }}
            >
              {z * 100}%
            </MenuItem>
          ))}
        </>
      )}
    </Dropdown>
  );
}

export function ShortcutHelp({ onClose }) {
  const closeButton = useRef(null);

  useEffect(() => {
    closeButton.current?.focus();
    function onKey(e) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card sc-dialog" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
        <div className="card-head">
          <h2 className="card-title">Keyboard shortcuts</h2>
          <button ref={closeButton} type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="sc-groups">
          {SHORTCUTS.map((group) => (
            <section key={group.title}>
              <h3>{group.title}</h3>
              {group.keys.map(([label, keys]) => (
                <div key={label} className="sc-row">
                  <span>{label}</span>
                  <kbd>{keys}</kbd>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
