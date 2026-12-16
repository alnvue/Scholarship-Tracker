import { Mark } from "@tiptap/react";

// Superscript (x²) and subscript (H₂O). Turning one on turns the other off.
function script(name, tag, other) {
  return Mark.create({
    name,
    excludes: other,
    parseHTML() {
      // Footnote numbers also use <sup>, so leave those alone
      return [{ tag, getAttrs: (el) => (el.hasAttribute("data-footnote") ? false : null) }];
    },
    renderHTML() {
      return [tag, 0];
    },
  });
}

export const Superscript = script("superscript", "sup", "superscript subscript");
export const Subscript = script("subscript", "sub", "subscript superscript");
