import { useEffect, useRef, useState } from "react";
import { useEditorState } from "@tiptap/react";
import { Dropdown, MenuItem, keepSelection } from "./Dropdown.jsx";
import { EdIcon } from "./icons.jsx";
import { PageIndicator, PageNumberMenu } from "./PageExtras.jsx";
import { InsertMenu, TextMenu, WordCount, ZoomMenu } from "./ToolMenus.jsx";
import { MIXED, readToolbarState, sizeToPt } from "./toolbarState.js";
import { FONTS, DEFAULT_FONT, SIZES, MIN_SIZE, MAX_SIZE, BLOCK_STYLES, LINE_SPACINGS, PAPERS, TEXT_COLORS, HIGHLIGHT_COLORS } from "./options.js";

// A plain toolbar button. onMouseDown keeps the essay's selection while clicking.
function Btn({ title, active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      className={`tb-btn${active ? " active" : ""}`}
      title={title}
      aria-label={title}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onMouseDown={keepSelection}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="tb-sep" aria-hidden="true" />;

// Matches a saved font ("'Times New Roman', serif") to its menu entry
function fontLabel(css) {
  if (!css) return DEFAULT_FONT.label;
  if (css === MIXED) return "";
  const first = css.split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
  const match = FONTS.find((f) => f.label.toLowerCase() === first);
  return match ? match.label : css.split(",")[0].replace(/['"]/g, "");
}

// The browser may report colors as "rgb(198, 40, 40)". The swatches use "#c62828".
function toHex(color) {
  if (!color) return null;
  if (color.startsWith("#")) return color.toLowerCase();
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  return (
    "#" +
    m
      .slice(1, 4)
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("")
  );
}

// Makes a typed link safe and complete: "google.com" -> "https://google.com"
function cleanUrl(raw) {
  const url = raw.trim();
  if (!url) return "";
  if (/^(javascript|data|vbscript):/i.test(url)) return "";
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url)) return `mailto:${url}`;
  return `https://${url}`;
}

function SizeControl({ editor, s }) {
  const pt = s.size === MIXED ? null : (sizeToPt(s.size) ?? s.blockSize);
  const shown = pt === null ? "" : String(pt);
  const [draft, setDraft] = useState(shown);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!typing) setDraft(shown);
  }, [shown, typing]);

  function apply(n) {
    const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n * 2) / 2));
    if (!Number.isFinite(size)) return;
    editor.chain().focus().setFontSize(`${size}pt`).run();
  }

  const base = pt ?? s.blockSize;

  return (
    <div className="tb-size" role="group" aria-label="Font size">
      <Btn title="Decrease font size" onClick={() => apply(base - 1)}>
        <EdIcon name="minus" size={14} />
      </Btn>
      <input
        className="tb-size-input"
        aria-label="Font size"
        title="Font size (type a number and press Enter)"
        inputMode="numeric"
        value={draft}
        onFocus={(e) => {
          setTyping(true);
          e.target.select();
        }}
        onBlur={() => setTyping(false)}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ""))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            const n = Number(draft);
            setTyping(false);
            if (n > 0) apply(n);
            else editor.commands.focus();
          } else if (e.key === "Escape") {
            setTyping(false);
            editor.commands.focus();
          }
        }}
      />
      <Dropdown title="Font size list" width={72}>
        {(close) =>
          SIZES.map((n) => (
            <MenuItem
              key={n}
              active={n === pt}
              onPick={() => {
                apply(n);
                close();
              }}
            >
              {n}
            </MenuItem>
          ))
        }
      </Dropdown>
      <Btn title="Increase font size" onClick={() => apply(base + 1)}>
        <EdIcon name="plus" size={14} />
      </Btn>
    </div>
  );
}

function Swatches({ colors, current, onPick, onCustom, noneLabel, onNone, customLabel }) {
  return (
    <div className="tb-swatch-panel">
      <MenuItem onPick={onNone} active={!current}>
        {noneLabel}
      </MenuItem>
      <div className="tb-swatches">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            className={`tb-swatch${toHex(current) === c ? " active" : ""}`}
            style={{ background: c }}
            title={c}
            aria-label={c}
            onMouseDown={keepSelection}
            onClick={() => onPick(c)}
          />
        ))}
      </div>
      <label className="tb-custom-color">
        {customLabel}
        <input type="color" value={toHex(current) || "#000000"} onChange={(e) => onCustom(e.target.value)} />
      </label>
    </div>
  );
}

function LinkMenu({ editor, s, open, setOpen }) {
  const [url, setUrl] = useState("");
  const range = useRef(null); // the text that was selected when the link box opened

  useEffect(() => {
    if (!open) return;
    const { from, to } = editor.state.selection;
    range.current = { from, to };
    setUrl(editor.getAttributes("link").href || "");
  }, [open, editor]);

  function apply(close) {
    const href = cleanUrl(url);
    if (!href || !range.current) return;

    const { from, to } = range.current;
    const insideLink = editor.state.doc.rangeHasMark(
      Math.max(0, from - 1),
      Math.min(editor.state.doc.content.size, to + 1),
      editor.schema.marks.link,
    );

    if (from === to && !insideLink) {
      // Nothing selected: insert the address itself as linked text
      editor
        .chain()
        .focus()
        .setTextSelection(from)
        .insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      editor.chain().focus().setTextSelection({ from, to }).extendMarkRange("link").setLink({ href }).run();
    }
    close();
  }

  return (
    <Dropdown title="Insert link (Ctrl+K)" label={<EdIcon name="link" />} width={300} open={open} onOpenChange={setOpen}>
      {(close) => (
        <form
          className="tb-link-form"
          onSubmit={(e) => {
            e.preventDefault();
            apply(close);
          }}
        >
          <input
            autoFocus
            onFocus={(e) => e.target.select()}
            className="tb-text-input"
            placeholder="Paste or type a link"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Link address"
          />
          <div className="tb-link-actions">
            <button type="submit" className="btn btn-sm btn-primary" disabled={!cleanUrl(url)}>
              Apply
            </button>
            {s.link && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  close();
                }}
              >
                Remove link
              </button>
            )}
          </div>
        </form>
      )}
    </Dropdown>
  );
}

export default function Toolbar({
  editor,
  onFind,
  linkOpen,
  setLinkOpen,
  paper,
  onPaper,
  wrap,
  pages,
  pageNumbers,
  onPageNumbers,
  onFootnote,
  onPrint,
  painting,
  onPaint,
  zoom,
  onZoom,
  onFit,
  countOpen,
  setCountOpen,
  onHelp,
}) {
  const s = useEditorState({ editor, selector: ({ editor: e }) => readToolbarState(e) });
  if (!s) return null;

  const run = () => editor.chain().focus();
  const blockLabel = BLOCK_STYLES.find((b) => b.key === s.block)?.label;

  function setBlock(key) {
    if (key === "p") run().setParagraph().run();
    else
      run()
        .setHeading({ level: Number(key[1]) })
        .run();
  }

  function indent(direction) {
    if (s.inList) run()[direction > 0 ? "sinkListItem" : "liftListItem"]("listItem").run();
    else run()[direction > 0 ? "indent" : "outdent"]().run();
  }

  function clearFormatting() {
    run().clearFormatting().run();
  }

  return (
    <div className="ed-toolbar" role="toolbar" aria-label="Formatting">
      <Btn title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => run().undo().run()}>
        <EdIcon name="undo" />
      </Btn>
      <Btn title="Redo (Ctrl+Y)" disabled={!s.canRedo} onClick={() => run().redo().run()}>
        <EdIcon name="redo" />
      </Btn>
      <Btn title="Find and replace (Ctrl+F or Ctrl+H)" onClick={onFind}>
        <EdIcon name="search" />
      </Btn>
      <Btn title="Print (Ctrl+P)" onClick={onPrint}>
        <EdIcon name="print" />
      </Btn>
      <Btn title="Paint format: click, then select the text to change" active={painting} onClick={onPaint}>
        <EdIcon name="paint" />
      </Btn>

      <Sep />

      <Dropdown title="Paragraph style" label={<span className="tb-label tb-w-style">{blockLabel}</span>} width={180}>
        {(close) =>
          BLOCK_STYLES.map((b) => (
            <MenuItem
              key={b.key}
              active={b.key === s.block}
              onPick={() => {
                setBlock(b.key);
                close();
              }}
            >
              <span className={`tb-style-preview tb-style-${b.key}`}>{b.label}</span>
            </MenuItem>
          ))
        }
      </Dropdown>

      <Dropdown
        title="Font"
        label={
          <span className="tb-label tb-w-font" style={{ fontFamily: s.font && s.font !== MIXED ? s.font : undefined }}>
            {fontLabel(s.font)}
          </span>
        }
        width={200}
      >
        {(close) =>
          FONTS.map((f) => (
            <MenuItem
              key={f.label}
              active={fontLabel(s.font) === f.label}
              style={{ fontFamily: f.css }}
              onPick={() => {
                if (f === DEFAULT_FONT) run().unsetFontFamily().run();
                else run().setFontFamily(f.css).run();
                close();
              }}
            >
              {f.label}
            </MenuItem>
          ))
        }
      </Dropdown>

      <SizeControl editor={editor} s={s} />

      <Sep />

      <Btn title="Bold (Ctrl+B)" active={s.bold} onClick={() => run().toggleBold().run()}>
        <b>B</b>
      </Btn>
      <Btn title="Italic (Ctrl+I)" active={s.italic} onClick={() => run().toggleItalic().run()}>
        <i style={{ fontFamily: "Georgia, serif" }}>I</i>
      </Btn>
      <Btn title="Underline (Ctrl+U)" active={s.underline} onClick={() => run().toggleUnderline().run()}>
        <u>U</u>
      </Btn>
      <Btn title="Strikethrough (Alt+Shift+5)" active={s.strike} onClick={() => run().toggleStrike().run()}>
        <s>S</s>
      </Btn>
      <TextMenu editor={editor} s={s} />

      <Dropdown
        title="Text color"
        label={
          <span className="tb-color-a">
            A<span className="tb-color-bar" style={{ background: s.color && s.color !== MIXED ? s.color : "currentColor" }} />
          </span>
        }
      >
        {(close) => (
          <Swatches
            colors={TEXT_COLORS}
            current={s.color === MIXED ? null : s.color}
            noneLabel="Default color"
            customLabel="Custom color"
            onNone={() => {
              run().unsetColor().run();
              close();
            }}
            onPick={(c) => {
              run().setColor(c).run();
              close();
            }}
            onCustom={(c) => editor.chain().setColor(c).run()}
          />
        )}
      </Dropdown>

      <Dropdown
        title="Highlight color"
        label={
          <span className="tb-color-a">
            <EdIcon name="marker" size={15} />
            <span className="tb-color-bar" style={{ background: s.highlight || "transparent" }} />
          </span>
        }
      >
        {(close) => (
          <Swatches
            colors={HIGHLIGHT_COLORS}
            current={s.highlight}
            noneLabel="No highlight"
            customLabel="Custom highlight"
            onNone={() => {
              run().unsetHighlight().run();
              close();
            }}
            onPick={(c) => {
              run().setHighlight({ color: c }).run();
              close();
            }}
            onCustom={(c) => editor.chain().setHighlight({ color: c }).run()}
          />
        )}
      </Dropdown>

      <LinkMenu editor={editor} s={s} open={linkOpen} setOpen={setLinkOpen} />
      {s.link && (
        <Btn title="Remove link" onClick={() => run().extendMarkRange("link").unsetLink().run()}>
          <EdIcon name="unlink" />
        </Btn>
      )}
      <Btn title="Add footnote (Ctrl+Alt+F)" onClick={onFootnote}>
        <span className="tb-footnote">
          x<sup>1</sup>
        </span>
      </Btn>

      <Sep />

      <Btn title="Align left (Ctrl+Shift+L)" active={s.align === "left"} onClick={() => run().setTextAlign("left").run()}>
        <EdIcon name="alignLeft" />
      </Btn>
      <Btn title="Align center (Ctrl+Shift+E)" active={s.align === "center"} onClick={() => run().setTextAlign("center").run()}>
        <EdIcon name="alignCenter" />
      </Btn>
      <Btn title="Align right (Ctrl+Shift+R)" active={s.align === "right"} onClick={() => run().setTextAlign("right").run()}>
        <EdIcon name="alignRight" />
      </Btn>
      <Btn title="Justify (Ctrl+Shift+J)" active={s.align === "justify"} onClick={() => run().setTextAlign("justify").run()}>
        <EdIcon name="alignJustify" />
      </Btn>

      <Dropdown title="Line and paragraph spacing" label={<EdIcon name="spacing" />} width={230}>
        {(close) => (
          <>
            {LINE_SPACINGS.map((l) => (
              <MenuItem
                key={l.value}
                active={String(s.lineHeight) === l.value}
                onPick={() => {
                  run().setBlockLineHeight(l.value).run();
                  close();
                }}
              >
                {l.label}
              </MenuItem>
            ))}
            <div className="tb-menu-label">Paragraph</div>
            <MenuItem
              onPick={() => {
                run().setTight(!s.tight).run();
                close();
              }}
            >
              {s.tight ? "Add space after paragraph" : "Remove space after paragraph"}
            </MenuItem>
            <MenuItem
              active={s.firstLine}
              onPick={() => {
                run().setFirstLine(!s.firstLine).run();
                close();
              }}
            >
              Indent first line
            </MenuItem>
          </>
        )}
      </Dropdown>

      <Btn title="Bulleted list (Ctrl+Shift+8)" active={s.bulletList} onClick={() => run().toggleBulletList().run()}>
        <EdIcon name="bullets" />
      </Btn>
      <Btn title="Numbered list (Ctrl+Shift+7)" active={s.orderedList} onClick={() => run().toggleOrderedList().run()}>
        <EdIcon name="numbers" />
      </Btn>
      <Btn title="Decrease indent (Ctrl+[)" onClick={() => indent(-1)}>
        <EdIcon name="outdent" />
      </Btn>
      <Btn title="Increase indent (Ctrl+])" onClick={() => indent(1)}>
        <EdIcon name="indent" />
      </Btn>

      <Sep />

      <Btn title="Clear formatting (Ctrl+\)" onClick={clearFormatting}>
        <EdIcon name="clear" />
      </Btn>

      <InsertMenu editor={editor} onFootnote={onFootnote} />
      <Btn title="Keyboard shortcuts (Ctrl+/)" onClick={onHelp}>
        <EdIcon name="keyboard" />
      </Btn>

      <span className="tb-spacer" />

      <WordCount editor={editor} pages={pages} open={countOpen} setOpen={setCountOpen} />
      <PageIndicator wrap={wrap} pages={pages} paper={paper} />
      <ZoomMenu zoom={zoom} onZoom={onZoom} onFit={onFit} />
      <PageNumberMenu settings={pageNumbers} onChange={onPageNumbers} />

      <Dropdown
        title="Paper size"
        align="right"
        label={
          <span className="tb-label">
            <EdIcon name="page" size={14} /> {paper.label}
          </span>
        }
        width={190}
      >
        {(close) =>
          PAPERS.map((p) => (
            <MenuItem
              key={p.key}
              active={p.key === paper.key}
              onPick={() => {
                onPaper(p.key);
                close();
              }}
            >
              {p.label} ({p.detail})
            </MenuItem>
          ))
        }
      </Dropdown>
    </div>
  );
}
