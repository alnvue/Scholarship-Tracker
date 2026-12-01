// The writing check and find tool work on plain text ("hello\nworld").
// The editor stores a tree of paragraphs instead, so this file translates between the two:
// a character number in the plain text <-> a position inside the editor.

export function buildTextIndex(doc) {
  let text = "";
  const pieces = []; // each run of text: where it starts in `text`, and its editor position
  let firstBlock = true;

  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      if (!firstBlock) text += "\n";
      firstBlock = false;
      return true;
    }
    if (node.isText) {
      pieces.push({ start: text.length, end: text.length + node.text.length, pos });
      text += node.text;
      return false;
    }
    if (node.type.name === "hardBreak") {
      pieces.push({ start: text.length, end: text.length + 1, pos });
      text += "\n";
      return false;
    }
    return true;
  });

  return { text, pieces };
}

// Editor position of the character at `offset` (use for the start of a range)
export function startPos(index, offset) {
  const piece = index.pieces.find((p) => offset >= p.start && offset < p.end);
  return piece ? piece.pos + (offset - piece.start) : null;
}

// Editor position just after the character before `offset` (use for the end of a range)
export function endPos(index, offset) {
  const piece = index.pieces.find((p) => offset > p.start && offset <= p.end);
  return piece ? piece.pos + (offset - piece.start) : null;
}

export function rangeFor(index, start, end) {
  if (start === end) {
    const at = startPos(index, start) ?? endPos(index, start);
    return at === null ? null : { from: at, to: at };
  }
  const from = startPos(index, start);
  const to = endPos(index, end);
  if (from === null || to === null || to < from) return null;
  return { from, to };
}
