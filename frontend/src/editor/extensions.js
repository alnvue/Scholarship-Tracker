import StarterKit from "@tiptap/starter-kit";
import { TextStyle, FontSize, FontFamily, Color } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Placeholder } from "@tiptap/extensions";
import { AutoFormat } from "./autoFormat.js";
import { BlockFormat } from "./blockFormat.js";
import { Subscript, Superscript } from "./scripts.js";
import { TextCommands } from "./textCommands.js";
import { SearchHighlight } from "./searchHighlight.js";
import { Footnote } from "./footnote.js";
import { Pagination } from "./pagination.js";

// Everything the essay editor knows how to do. Each line turns on one feature.
// `pages` is passed to the page layout: { getPaper, onLayout }. onOpenNote(index) runs when a
// footnote number is clicked.
export function makeExtensions({ pages, onOpenNote }) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      code: false,
      codeBlock: false,
      link: {
        openOnClick: false, // clicking a link while writing puts the cursor there instead of leaving the page
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      },
    }),
    TextStyle, // the <span style="..."> mark that font size, font, and color are stored on
    FontSize,
    FontFamily,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    BlockFormat,
    Superscript,
    Subscript,
    TextCommands,
    AutoFormat,
    SearchHighlight,
    Footnote.configure({ onOpen: onOpenNote }),
    Pagination.configure(pages),
    Placeholder.configure({ placeholder: "Start writing your essay…" }),
  ];
}
