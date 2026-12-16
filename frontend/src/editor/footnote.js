import { Node } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

// A footnote is one small marker inside the essay that carries its own note text.
// The number isn't stored. It is counted from the top, so adding or deleting a footnote renumbers
// the rest. pagination.js makes room for the notes and EssayEditor.jsx shows them under each page.

const footnoteKey = new PluginKey("footnote");

// Every footnote in the essay, in order: [{ pos, text }]
export function listFootnotes(doc) {
  const found = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "footnote") found.push({ pos, text: node.attrs.text });
  });
  return found;
}

function numberThem(doc) {
  return DecorationSet.create(
    doc,
    listFootnotes(doc).map(({ pos }, i) => Decoration.node(pos, pos + 1, { "data-number": String(i + 1) })),
  );
}

// Options: onOpen(index) is called when a footnote number in the essay is clicked
export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,

  addOptions() {
    return { onOpen: () => {} };
  },

  addAttributes() {
    return {
      text: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-footnote") || "",
        renderHTML: (attrs) => ({ "data-footnote": attrs.text }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "sup[data-footnote]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sup", HTMLAttributes];
  },

  renderText() {
    return "";
  },

  addProseMirrorPlugins() {
    const { onOpen } = this.options;
    return [
      new Plugin({
        key: footnoteKey,
        state: {
          init: (_config, state) => numberThem(state.doc),
          apply: (tr, old) => (tr.docChanged ? numberThem(tr.doc) : old),
        },
        props: {
          decorations: (state) => footnoteKey.getState(state),
          handleClickOn(view, _pos, node, nodePos, _event, direct) {
            if (!direct || node.type.name !== "footnote") return false;
            onOpen(listFootnotes(view.state.doc).findIndex((f) => f.pos === nodePos));
            return true;
          },
        },
      }),
    ];
  },
});
