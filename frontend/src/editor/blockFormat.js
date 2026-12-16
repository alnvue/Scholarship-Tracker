import { Extension } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";

const INDENT_PX = 48; // half an inch, like Word and Google Docs
const MAX_INDENT = 8;
const TYPES = ["paragraph", "heading"];

// Changes the settings of every paragraph or heading in the selection.
// `change` gets the current settings and returns the new ones, or null to leave that one alone.
function changeBlocks(state, tr, dispatch, change) {
  const { from, to } = state.selection;
  let changed = false;

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!TYPES.includes(node.type.name)) return true;
    const next = change(node.attrs);
    if (next) {
      changed = true;
      if (dispatch) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...next });
    }
    return false;
  });

  return changed;
}

const moveIndent = (delta) => (attrs) => {
  const next = Math.max(0, Math.min(MAX_INDENT, (attrs.indent || 0) + delta));
  return next === (attrs.indent || 0) ? null : { indent: next };
};

// The paragraph the cursor is in, if the cursor is at its very start
function blockAtStart(state) {
  const { empty, $from } = state.selection;
  return empty && $from.parentOffset === 0 && TYPES.includes($from.parent.type.name) ? $from.parent : null;
}

// Paragraph-level formatting: line spacing, indentation, space after, and page breaks.
// All of it is saved on the paragraph itself, so it survives saving and reopening.
export const BlockFormat = Extension.create({
  name: "blockFormat",
  priority: 200, // runs before the editor's own Tab, Backspace, and Ctrl+Enter

  addGlobalAttributes() {
    return [
      {
        types: TYPES,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => el.style.lineHeight || null,
            renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) => {
              const px = parseInt(el.style.marginLeft, 10);
              return px > 0 ? Math.min(MAX_INDENT, Math.round(px / INDENT_PX)) : 0;
            },
            renderHTML: (attrs) => (attrs.indent ? { style: `margin-left: ${attrs.indent * INDENT_PX}px` } : {}),
          },
          firstLine: {
            default: false,
            parseHTML: (el) => parseFloat(el.style.textIndent) > 0,
            renderHTML: (attrs) => (attrs.firstLine ? { style: `text-indent: ${INDENT_PX}px` } : {}),
          },
          tight: {
            default: false, // true removes the space after the paragraph
            parseHTML: (el) => el.style.marginBottom !== "" && parseFloat(el.style.marginBottom) === 0,
            renderHTML: (attrs) => (attrs.tight ? { style: "margin-bottom: 0" } : {}),
          },
          pageBreak: {
            default: false, // true starts a new page at this paragraph
            keepOnSplit: false,
            parseHTML: (el) => ["page", "always"].includes(el.style.breakBefore),
            renderHTML: (attrs) => (attrs.pageBreak ? { style: "break-before: page" } : {}),
          },
        },
      },
    ];
  },

  addCommands() {
    const change =
      (fn) =>
      ({ state, tr, dispatch }) =>
        changeBlocks(state, tr, dispatch, fn);

    return {
      setBlockLineHeight: (value) => change(() => ({ lineHeight: value })),
      setTight: (tight) => change(() => ({ tight })),
      setFirstLine: (firstLine) => change(() => ({ firstLine })),
      indent: () => change(moveIndent(1)),
      outdent: () => change(moveIndent(-1)),

      // Starts a new page at the cursor
      insertPageBreak:
        () =>
        ({ state, chain }) => {
          const atStart = blockAtStart(state);
          const here = chain();
          if (!atStart || !atStart.content.size || state.selection.from <= 1) here.splitBlock();
          return here
            .command(({ tr, dispatch }) => {
              const { $from } = tr.selection;
              if (!TYPES.includes($from.parent.type.name)) return false;
              if (dispatch) tr.setNodeMarkup($from.before(), undefined, { ...$from.parent.attrs, pageBreak: true });
              return true;
            })
            .scrollIntoView()
            .run();
        },

      // Swaps the paragraph or list item at the cursor with the one above (-1) or below (1)
      moveBlock:
        (direction) =>
        ({ state, tr, dispatch }) => {
          const { $from, $to } = state.selection;
          let depth = 1;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name === "listItem") {
              depth = d;
              break;
            }
          }
          if ($from.depth < depth || $to.depth < depth || $from.before(depth) !== $to.before(depth)) return false;

          const parent = $from.node(depth - 1);
          const index = $from.index(depth - 1);
          const other = parent.maybeChild(index + direction);
          if (!other) return false;

          if (dispatch) {
            const node = $from.node(depth);
            const start = $from.before(depth);
            const target = direction < 0 ? start - other.nodeSize : start + other.nodeSize;
            tr.delete(start, start + node.nodeSize).insert(target, node);
            const shift = target - start;
            tr.setSelection(TextSelection.create(tr.doc, state.selection.anchor + shift, state.selection.head + shift));
            tr.scrollIntoView();
          }
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    const { editor } = this;
    const inList = () => editor.isActive("listItem");

    return {
      // Tab at the start of a paragraph indents its first line, then the whole paragraph.
      // Anywhere else it adds a tab space. With text selected it indents everything selected.
      Tab: () => {
        if (inList()) {
          editor.commands.sinkListItem("listItem");
          return true;
        }
        if (!editor.state.selection.empty) editor.commands.indent();
        else {
          const block = blockAtStart(editor.state);
          if (!block) editor.commands.insertContent({ type: "text", text: "\t", marks: editor.state.selection.$from.marks().map((m) => m.toJSON()) });
          else if (!block.attrs.firstLine && !block.attrs.indent) editor.commands.setFirstLine(true);
          else editor.commands.indent();
        }
        return true; // never let Tab jump out of the essay
      },

      "Shift-Tab": () => {
        if (inList()) editor.commands.liftListItem("listItem");
        else if (!editor.commands.outdent()) editor.commands.setFirstLine(false);
        return true;
      },

      // Backspace at the start of a paragraph takes back one indent or page break at a time
      Backspace: () => {
        const block = blockAtStart(editor.state);
        if (!block) return false;
        if (block.attrs.indent) return editor.commands.outdent();
        if (block.attrs.firstLine) return editor.commands.setFirstLine(false);
        if (block.attrs.pageBreak) return editor.commands.updateAttributes(block.type.name, { pageBreak: false });
        return false;
      },

      "Mod-Enter": () => editor.commands.insertPageBreak(),
      "Alt-Shift-ArrowUp": () => editor.commands.moveBlock(-1) || true,
      "Alt-Shift-ArrowDown": () => editor.commands.moveBlock(1) || true,
    };
  },
});
