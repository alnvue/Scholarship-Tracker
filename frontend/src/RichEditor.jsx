import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

const ALLOWED = new Set(["P", "DIV", "BR", "B", "STRONG", "I", "EM", "U", "H2", "H3", "UL", "OL", "LI", "BLOCKQUOTE", "SPAN"]);
const BLOCKS = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "BLOCKQUOTE", "UL", "OL"]);
const ALIGNS = ["left", "center", "right", "justify"];
const SIZES = [10, 12, 14, 16, 18, 24, 32];

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function textToHtml(text) {
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
    .join("");
}

// Keeps only simple formatting tags. Everything else is removed.
function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");

  function clean(node) {
    const out = document.createDocumentFragment();

    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        out.appendChild(document.createTextNode(child.nodeValue));
      } else if (child.nodeType === 1) {
        const tag = child.tagName;

        if (tag === "SCRIPT" || tag === "STYLE") continue;

        if (!ALLOWED.has(tag)) {
          out.appendChild(clean(child)); // drop the tag, keep its text
          continue;
        }

        const el = document.createElement(tag.toLowerCase());
        const align = child.style ? child.style.textAlign : "";
        if (ALIGNS.includes(align)) el.style.textAlign = align;
        const size = child.style ? child.style.fontSize : "";
        if (tag === "SPAN" && /^\d+px$/.test(size)) el.style.fontSize = size;

        el.appendChild(clean(child));
        out.appendChild(el);
      }
    }

    return out;
  }

  const box = document.createElement("div");
  box.appendChild(clean(doc.body));
  return box.innerHTML;
}

// Plain text of the editor, plus where each piece of text lives in the page.
function buildMap(root) {
  let text = "";
  const spans = [];

  function newline() {
    if (text.length > 0 && !text.endsWith("\n")) text += "\n";
  }

  function walk(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const value = child.nodeValue.replace(/\u00a0/g, " ");
        spans.push({ node: child, start: text.length, end: text.length + value.length });
        text += value;
      } else if (child.nodeType === 1) {
        if (child.tagName === "BR") {
          text += "\n";
          continue;
        }

        const block = BLOCKS.has(child.tagName);
        if (block) newline();
        walk(child);
        if (block) newline();
      }
    }
  }

  walk(root);
  return { text: text.replace(/\n+$/, ""), spans };
}

function locateStart(spans, pos) {
  for (const s of spans) {
    if (pos >= s.start && pos < s.end) return [s.node, pos - s.start];
    if (s.start >= pos) return [s.node, 0];
  }
  return null;
}

function locateEnd(spans, pos) {
  let last = null;
  for (const s of spans) {
    if (pos > s.start && pos <= s.end) return [s.node, pos - s.start];
    if (s.end <= pos) last = [s.node, s.end - s.start];
  }
  return last;
}

const RichEditor = forwardRef(function RichEditor({ docKey, html, text, onLoad, onChange, ui, theme, pageStyle, pageWidth }, ref) {
  const box = useRef(null);
  const savedRange = useRef(null);
  const [active, setActive] = useState({});

  function snapshot() {
    const root = box.current;
    let value = root.innerHTML;

    if (/^(<(p|div)><br><\/(p|div)>|<br>)$/.test(value)) {
      root.innerHTML = "";
      value = "";
    }

    return { html: value, text: buildMap(root).text };
  }

  function emit() {
    const snap = snapshot();
    onChange(snap.html, snap.text);
  }

  // Load an essay whenever a different one is opened
  useEffect(() => {
    document.execCommand("defaultParagraphSeparator", false, "p");

    const root = box.current;
    root.innerHTML = html ? sanitizeHtml(html) : text ? textToHtml(text) : "";

    const snap = snapshot();
    onLoad(snap.html, snap.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey]);

    // Checks whether the cursor is in bold, italic, or underlined text
  function refreshActive() {
    const sel = window.getSelection();
    if (!box.current || !sel.rangeCount || !box.current.contains(sel.anchorNode)) return;
    savedRange.current = sel.getRangeAt(0).cloneRange();

    setActive({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
    });
  }

  // Check again every time the cursor moves
  useEffect(() => {
    document.addEventListener("selectionchange", refreshActive);
    return () => document.removeEventListener("selectionchange", refreshActive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function rangeFor(start, end) {
    const { spans } = buildMap(box.current);
    const a = locateStart(spans, start);
    const b = locateEnd(spans, end);
    if (!a || !b) return null;

    const range = document.createRange();
    range.setStart(a[0], a[1]);
    range.setEnd(b[0], b[1]);
    return range;
  }

  function select(range) {
    box.current.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  useImperativeHandle(ref, () => ({
    replaceRange(start, end, replacement) {
      const range = rangeFor(start, end);
      if (!range) return;

      select(range);
      document.execCommand("insertText", false, replacement);
    },
    selectRange(start, end) {
      const range = rangeFor(start, end);
      if (!range) return;

      select(range);
      const el = range.startContainer.parentElement;
      if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
    },
  }));

  function run(command, value) {
    box.current.focus();
    document.execCommand(command, false, value);
    refreshActive();  // <- add this line
    emit();
  }

  // Changes the size of only the selected text
  function setSize(px) {
    box.current.focus();

    // Put the selection back (the dropdown took focus away)
    const sel = window.getSelection();
    if (savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }

    // The browser marks the selection with an old <font size="7"> tag...
    document.execCommand("styleWithCSS", false, false);
    document.execCommand("fontSize", false, "7");

    // ...then each one is swapped for a <span> with the exact size
    const spans = [];
    for (const font of box.current.querySelectorAll('font[size="7"]')) {
      const span = document.createElement("span");
      span.style.fontSize = '${px}px';
      span.append(...font.childNodes);
      font.replaceWith(span);
      spans.push(span);
    }

    // Keep the same words selected so you can keep formatting them
    if (spans.length) {
      const range = document.createRange();
      range.setStartBefore(spans[0]);
      range.setEndAfter(spans[spans.length - 1]);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    emit();
  }

  // Paste as plain text so web formatting and hidden code never get in
  function handlePaste(event) {
    event.preventDefault();

    const pasted = event.clipboardData.getData("text/plain").replace(/\r/g, "");
    const lines = pasted.split("\n");

    if (lines.length === 1) {
      document.execCommand("insertText", false, lines[0]);
    } else {
      const markup = lines.map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`).join("");
      document.execCommand("insertHTML", false, markup);
    }

    emit();
  }

  function tool(label, title, action, extra = {}, on = false) {
    return (
      <button
        key={title}
        type="button"
        title={title}
        onMouseDown={(e) => {
          e.preventDefault();
          action();
        }}
        style={{
          ...ui.small,
          ...extra,
          minWidth: 32,
          background: on ? theme.accent : theme.card,
          color: on ? "#ffffff" : theme.text,
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          padding: 8,
          border: `1px solid ${theme.border}`,
          borderBottom: "none",
          background: theme.card,
          position: "sticky",
          top: 0,
          zIndex: 2,
        }}
      >
        {tool("B", "Bold (Ctrl+B)", () => run("bold"), { fontWeight: "bold" }, active.bold)}
        {tool("I", "Italic (Ctrl+I)", () => run("italic"), { fontStyle: "italic" }, active.italic)}
        {tool("U", "Underline (Ctrl+U)", () => run("underline"), { textDecoration: "underline" }, active.underline)}
        {tool("Heading", "Heading", () => run("formatBlock", "<h2>"))}
        {tool("Subheading", "Subheading", () => run("formatBlock", "<h3>"))}
        {tool("Normal", "Normal text", () => run("formatBlock", "<p>"))}
                <select
          title="Text size"
          value=""
          onChange={(e) => {
            if (e.target.value) setSize(Number(e.target.value));
          }}
          style={{ ...ui.small, background: theme.card, color: theme.text }}
        >
          <option value="">Size</option>
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {tool("• List", "Bulleted list", () => run("insertUnorderedList"))}
        {tool("1. List", "Numbered list", () => run("insertOrderedList"))}
        {tool("Quote", "Quote", () => run("formatBlock", "<blockquote>"))}
        {tool("Left", "Align left", () => run("justifyLeft"))}
        {tool("Center", "Align center", () => run("justifyCenter"))}
        {tool("Right", "Align right", () => run("justifyRight"))}
        {tool("Undo", "Undo (Ctrl+Z)", () => run("undo"))}
        {tool("Redo", "Redo (Ctrl+Y)", () => run("redo"))}
        {tool("Clear", "Clear formatting", () => run("removeFormat"))}
      </div>

      <div className="doc-desk">
        <div
          ref={box}
          className="rte doc-page"
          contentEditable
          suppressContentEditableWarning
          spellCheck={true}
          data-placeholder="Write or paste your essay here..."
          onInput={emit}
          onPaste={handlePaste}
          onDrop={(e) => e.preventDefault()}
          style={{ ...pageStyle, maxWidth: pageWidth }}
        />
      </div>
    </div>
  );
});

export default RichEditor;