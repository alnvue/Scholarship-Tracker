import { Extension } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import { MAX_SIZE, MIN_SIZE, SIZES } from "./options.js";
import { MIXED, readToolbarState, sizeToPt } from "./toolbarState.js";

const CHARACTER_STYLES = ["bold", "italic", "underline", "strike", "highlight", "superscript", "subscript", "textStyle"];

// The selection, or the word the cursor is in when nothing is selected
export function selectionOrWord(state) {
  const { from, to, empty, $from } = state.selection;
  if (!empty) return { from, to };
  if (!$from.parent.isTextblock) return null;

  const text = $from.parent.textBetween(0, $from.parent.content.size, "\n", " ");
  const isWord = (c) => c !== undefined && /[\p{L}\p{N}'’-]/u.test(c);
  let a = $from.parentOffset;
  let b = a;
  while (isWord(text[a - 1])) a--;
  while (isWord(text[b])) b++;
  return a === b ? null : { from: $from.start() + a, to: $from.start() + b };
}

const toTitle = (text) => text.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());

export const CASES = [
  { key: "lower", label: "lowercase", convert: (t) => t.toLowerCase() },
  { key: "upper", label: "UPPERCASE", convert: (t) => t.toUpperCase() },
  { key: "title", label: "Title Case", convert: toTitle },
];

// ----- Copying formatting from one place to another -----

export function readFormat(editor) {
  const { state } = editor;
  const { $from, empty } = state.selection;
  const node = empty ? null : state.doc.nodeAt($from.pos);
  const marks = (node?.isText ? node.marks : state.storedMarks || $from.marks()).filter((m) => CHARACTER_STYLES.includes(m.type.name));
  const { pageBreak: _ignored, ...attrs } = $from.parent.attrs;
  return { marks, type: $from.parent.type, attrs };
}

export function applyFormat(editor, format) {
  const { state } = editor;
  const range = selectionOrWord(state);
  if (!range || !format) return false;
  const { from, to } = range;
  const { tr, schema } = state;

  CHARACTER_STYLES.forEach((name) => tr.removeMark(from, to, schema.marks[name]));
  format.marks.forEach((mark) => tr.addMark(from, to, mark));

  // Paragraph settings only follow when a whole paragraph was selected
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true;
    const whole = from <= pos + 1 && to >= pos + node.nodeSize - 1;
    if (whole && node.content.size) tr.setNodeMarkup(pos, format.type, { ...format.attrs, pageBreak: node.attrs.pageBreak });
    return false;
  });

  editor.view.dispatch(tr);
  return true;
}

// ----- Commands and shortcuts for text -----

export const TextCommands = Extension.create({
  name: "textCommands",
  priority: 190,

  addStorage() {
    return { format: null }; // what Ctrl+Alt+C copied
  },

  addCommands() {
    return {
      clearFormatting:
        () =>
        ({ chain }) => {
          const all = chain();
          CHARACTER_STYLES.forEach((name) => all.unsetMark(name));
          return all.run();
        },

      changeCase:
        (key) =>
        ({ state, tr, dispatch }) => {
          const range = selectionOrWord(state);
          const convert = CASES.find((c) => c.key === key)?.convert;
          if (!range || !convert) return false;

          // Convert a paragraph at a time, so a word that is half bold still counts as one word
          const edits = [];
          state.doc.nodesBetween(range.from, range.to, (block, blockPos) => {
            if (!block.isTextblock) return true;
            const start = Math.max(range.from, blockPos + 1);
            const end = Math.min(range.to, blockPos + block.nodeSize - 1);
            if (end <= start) return false;
            const before = state.doc.textBetween(start, end, "\n", "￼");
            const after = convert(before);
            const sameLength = after.length === before.length;
            state.doc.nodesBetween(start, end, (node, pos) => {
              if (!node.isText) return true;
              const a = Math.max(start, pos);
              const b = Math.min(end, pos + node.nodeSize);
              const text = sameLength ? after.slice(a - start, b - start) : convert(node.text.slice(a - pos, b - pos));
              if (text !== node.text.slice(a - pos, b - pos)) edits.push({ a, b, node: state.schema.text(text, node.marks) });
              return false;
            });
            return false;
          });

          if (dispatch) {
            edits.reverse().forEach((e) => tr.replaceWith(e.a, e.b, e.node));
            const { anchor, head } = state.selection;
            const limit = tr.doc.content.size;
            tr.setSelection(TextSelection.between(tr.doc.resolve(Math.min(anchor, limit)), tr.doc.resolve(Math.min(head, limit))));
          }
          return true;
        },

      // Next size up (1) or down (-1) in the size list
      stepFontSize:
        (direction) =>
        ({ editor, commands }) => {
          const s = readToolbarState(editor);
          const now = (s.size === MIXED ? null : sizeToPt(s.size)) ?? s.blockSize;
          const next = direction > 0 ? SIZES.find((n) => n > now) : SIZES.findLast((n) => n < now);
          const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, next ?? now + direction));
          return commands.setFontSize(`${size}pt`);
        },

      insertDate:
        () =>
        ({ commands }) =>
          commands.insertContent(new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })),
    };
  },

  addKeyboardShortcuts() {
    const { editor, storage } = this;
    const run = (name, ...args) => () => {
      editor.commands[name](...args);
      return true; // always keep the browser from using the key for something else
    };
    const step = (direction) => () => {
      if (editor.isActive("listItem")) editor.commands[direction > 0 ? "sinkListItem" : "liftListItem"]("listItem");
      else editor.commands[direction > 0 ? "indent" : "outdent"]();
      return true;
    };
    let lastCase = -1;

    return {
      "Mod-.": run("toggleMark", "superscript"),
      "Mod-,": run("toggleMark", "subscript"),
      "Mod->": run("stepFontSize", 1),
      "Mod-<": run("stepFontSize", -1),
      "Alt-Shift-5": run("toggleStrike"),
      "Mod-Shift-x": run("toggleStrike"),
      "Mod-\\": run("clearFormatting"),
      "Mod-Space": run("clearFormatting"),
      "Mod-]": step(1),
      "Mod-[": step(-1),
      "Mod-m": step(1),
      "Mod-Shift-m": step(-1),
      "Mod-l": run("setTextAlign", "left"),
      "Mod-e": run("setTextAlign", "center"),
      "Mod-j": run("setTextAlign", "justify"),
      "Alt-Shift-d": run("insertDate"),
      "Shift-F3": () => {
        lastCase = (lastCase + 1) % CASES.length;
        editor.commands.changeCase(CASES[lastCase].key);
        return true;
      },
      "Mod-Alt-c": () => {
        storage.format = readFormat(editor);
        return true;
      },
      "Mod-Alt-v": () => {
        applyFormat(editor, storage.format);
        return true;
      },
    };
  },
});
