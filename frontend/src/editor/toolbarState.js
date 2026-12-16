import { BLOCK_SIZES, DEFAULT_LINE_SPACING } from "./options.js";

export const MIXED = "mixed";

// Reads one textStyle value (fontSize, fontFamily, color) for the cursor or selection.
// Returns null when the text has no value set, or MIXED when the selection has several.
function textStyleValue(editor, key) {
  const { state } = editor;
  const { from, to, empty, $from } = state.selection;

  if (empty) {
    const marks = state.storedMarks || $from.marks();
    const style = marks.find((m) => m.type.name === "textStyle");
    return style?.attrs[key] || null;
  }

  const values = new Set();
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isText) {
      const style = node.marks.find((m) => m.type.name === "textStyle");
      values.add(style?.attrs[key] || null);
    }
  });

  if (values.size > 1) return MIXED;
  return values.size ? [...values][0] : null;
}

function blockStyle(editor) {
  for (const level of [1, 2, 3]) {
    if (editor.isActive("heading", { level })) return `h${level}`;
  }
  return "p";
}

// Everything the toolbar needs to show, read from the editor each time it changes
export function readToolbarState(editor) {
  const block = blockStyle(editor);
  const blockAttrs = editor.getAttributes(block === "p" ? "paragraph" : "heading");
  const highlight = editor.isActive("highlight") ? editor.getAttributes("highlight").color || "#fff59d" : null;

  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    size: textStyleValue(editor, "fontSize"),
    blockSize: BLOCK_SIZES[block],
    font: textStyleValue(editor, "fontFamily"),
    color: textStyleValue(editor, "color"),
    highlight,
    block,
    align: ["center", "right", "justify"].find((a) => editor.isActive({ textAlign: a })) || "left",
    lineHeight: blockAttrs.lineHeight || DEFAULT_LINE_SPACING,
    tight: !!blockAttrs.tight,
    firstLine: !!blockAttrs.firstLine,
    superscript: editor.isActive("superscript"),
    subscript: editor.isActive("subscript"),
    blockquote: editor.isActive("blockquote"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    inList: editor.isActive("listItem"),
    link: editor.isActive("link"),
    href: editor.getAttributes("link").href || "",
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

// "16px" -> 12, "12pt" -> 12. Anything else -> null.
export function sizeToPt(value) {
  if (!value || value === MIXED) return null;
  const n = parseFloat(value);
  if (Number.isNaN(n)) return null;
  const points = String(value).endsWith("pt") ? n : n * 0.75;
  return Math.round(points * 2) / 2;
}
