// Choices shown in the editor toolbar. Change these lists to add or remove options.

export const FONTS = [
  { label: "Arial", css: "Arial, Helvetica, sans-serif" },
  { label: "Times New Roman", css: "'Times New Roman', Times, serif" },
  { label: "Calibri", css: "Calibri, Carlito, sans-serif" },
  { label: "Cambria", css: "Cambria, Caladea, serif" },
  { label: "Georgia", css: "Georgia, serif" },
  { label: "Garamond", css: "Garamond, 'EB Garamond', serif" },
  { label: "Verdana", css: "Verdana, Geneva, sans-serif" },
  { label: "Trebuchet MS", css: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", css: "'Courier New', Courier, monospace" },
];

// Text with no font chosen uses the page font, which is the first one in the list
export const DEFAULT_FONT = FONTS[0];

// Font sizes are in points, the same numbers Word and Google Docs use
export const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
export const MIN_SIZE = 4;
export const MAX_SIZE = 96;

// Size of text that has no size chosen, by paragraph style (matches editor.css)
export const BLOCK_SIZES = { p: 12, h1: 24, h2: 18, h3: 15 };

export const BLOCK_STYLES = [
  { key: "p", label: "Normal text" },
  { key: "h1", label: "Heading 1" },
  { key: "h2", label: "Heading 2" },
  { key: "h3", label: "Heading 3" },
];

export const LINE_SPACINGS = [
  { label: "Single", value: "1" },
  { label: "1.15", value: "1.15" },
  { label: "1.5", value: "1.5" },
  { label: "Double", value: "2" },
  { label: "2.5", value: "2.5" },
  { label: "Triple", value: "3" },
];
export const DEFAULT_LINE_SPACING = "1.15";

// Paper sizes in screen pixels (96 pixels = 1 inch)
export const PAPERS = [
  { key: "letter", label: "Letter", detail: "8.5 × 11 in", width: 816, height: 1056 },
  { key: "a4", label: "A4", detail: "210 × 297 mm", width: 794, height: 1123 },
];
export const PAGE_MARGIN = 96; // 1 inch on every side
export const PAGE_GAP = 28; // space between two pages on screen

export const PAGE_NUMBER_EDGE = 44; // how far page numbers sit from the edge of the paper
export const NUMBER_POSITIONS = [
  { key: "top-left", label: "Top left" },
  { key: "top-center", label: "Top center" },
  { key: "top-right", label: "Top right" },
  { key: "bottom-left", label: "Bottom left" },
  { key: "bottom-center", label: "Bottom center" },
  { key: "bottom-right", label: "Bottom right" },
];
export const PREFIX_LENGTH = 40; // longest text allowed before a page number
export const NUMBER_FORMATS = ["number", "page", "page-of"]; // "1", "Page 1", "Page 1 of 5"

export const NOTE_SPACE = 22; // room between the essay and its footnotes, with the line in the middle

export const TEXT_COLORS = [
  "#000000", "#434343", "#666666", "#999999",
  "#c62828", "#e65100", "#f9a825", "#2e7d32",
  "#00838f", "#1565c0", "#4527a0", "#ad1457",
];

export const HIGHLIGHT_COLORS = [
  "#fff59d", "#ffe0b2", "#ffcdd2", "#f8bbd0",
  "#e1bee7", "#bbdefb", "#b2ebf2", "#c8e6c9",
];

export const ZOOMS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2];

export const SPECIAL_CHARACTERS = [..."—–…“”‘’•áéíóúñüçàèêëïôö¿¡©®™°±×÷½¼¾§¶†€£¢→←≤≥≠"];

// Shown in the keyboard shortcuts window (Ctrl+/)
export const SHORTCUTS = [
  {
    title: "Text",
    keys: [
      ["Bold", "Ctrl+B"],
      ["Italic", "Ctrl+I"],
      ["Underline", "Ctrl+U"],
      ["Strikethrough", "Alt+Shift+5"],
      ["Superscript", "Ctrl+."],
      ["Subscript", "Ctrl+,"],
      ["Bigger text", "Ctrl+Shift+>"],
      ["Smaller text", "Ctrl+Shift+<"],
      ["Change case", "Shift+F3"],
      ["Clear formatting", "Ctrl+\\"],
      ["Copy formatting", "Ctrl+Alt+C"],
      ["Paste formatting", "Ctrl+Alt+V"],
    ],
  },
  {
    title: "Paragraphs",
    keys: [
      ["Indent first line, or add a tab", "Tab"],
      ["Take back an indent", "Shift+Tab or Backspace"],
      ["Increase indent", "Ctrl+]"],
      ["Decrease indent", "Ctrl+["],
      ["Align left", "Ctrl+Shift+L"],
      ["Center", "Ctrl+Shift+E"],
      ["Align right", "Ctrl+Shift+R"],
      ["Justify", "Ctrl+Shift+J"],
      ["Normal text", "Ctrl+Alt+0"],
      ["Heading 1, 2, or 3", "Ctrl+Alt+1, 2, 3"],
      ["Numbered list", "Ctrl+Shift+7"],
      ["Bulleted list", "Ctrl+Shift+8"],
      ["Block quote", "Ctrl+Shift+B"],
      ["Move paragraph up or down", "Alt+Shift+↑ or ↓"],
      ["New line, same paragraph", "Shift+Enter"],
    ],
  },
  {
    title: "Essay",
    keys: [
      ["Undo", "Ctrl+Z"],
      ["Redo", "Ctrl+Y"],
      ["Paste without formatting", "Ctrl+Shift+V"],
      ["Link", "Ctrl+K"],
      ["Footnote", "Ctrl+Alt+F"],
      ["Page break", "Ctrl+Enter"],
      ["Today's date", "Alt+Shift+D"],
      ["Find", "Ctrl+F"],
      ["Find and replace", "Ctrl+H"],
      ["Word count", "Ctrl+Shift+C"],
      ["Print", "Ctrl+P"],
      ["Save", "Ctrl+S"],
      ["This list", "Ctrl+/"],
    ],
  },
];
