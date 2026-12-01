import { Extension } from "@tiptap/react";

const INDENT_PX = 36;
const MAX_INDENT = 8;
const TYPES = ["paragraph", "heading"];

// Changes the indent of every paragraph or heading in the selection
function changeIndent(state, tr, dispatch, delta) {
  const { from, to } = state.selection;
  let changed = false;

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!TYPES.includes(node.type.name)) return true;

    const next = Math.max(0, Math.min(MAX_INDENT, (node.attrs.indent || 0) + delta));
    if (next !== (node.attrs.indent || 0)) {
      changed = true;
      if (dispatch) tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
    }
    return false;
  });

  return changed;
}

// Paragraph-level formatting: line spacing and indentation.
// Both are saved on the paragraph itself, so they survive saving and reopening.
export const BlockFormat = Extension.create({
  name: "blockFormat",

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
        },
      },
    ];
  },

  addCommands() {
    return {
      setBlockLineHeight:
        (value) =>
        ({ commands }) => {
          const a = commands.updateAttributes("paragraph", { lineHeight: value });
          const b = commands.updateAttributes("heading", { lineHeight: value });
          return a || b;
        },
      indent:
        () =>
        ({ state, tr, dispatch }) =>
          changeIndent(state, tr, dispatch, 1),
      outdent:
        () =>
        ({ state, tr, dispatch }) =>
          changeIndent(state, tr, dispatch, -1),
    };
  },

  addKeyboardShortcuts() {
    return {
      Tab: () =>
        this.editor.isActive("listItem") ? this.editor.commands.sinkListItem("listItem") : this.editor.commands.indent(),
      "Shift-Tab": () =>
        this.editor.isActive("listItem") ? this.editor.commands.liftListItem("listItem") : this.editor.commands.outdent(),
    };
  },
});
