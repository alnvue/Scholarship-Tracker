// Choices shown in the editor toolbar. Change these lists to add or remove options.

export const FONTS = [
  { label: "Arial", css: "Arial, Helvetica, sans-serif" },
  { label: "Times New Roman", css: "'Times New Roman', Times, serif" },
  { label: "Georgia", css: "Georgia, serif" },
  { label: "Garamond", css: "Garamond, 'EB Garamond', serif" },
  { label: "Verdana", css: "Verdana, Geneva, sans-serif" },
  { label: "Trebuchet MS", css: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", css: "'Courier New', Courier, monospace" },
];

// Text with no font chosen uses the page font, which is the first one in the list
export const DEFAULT_FONT = FONTS[0];

export const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48];
export const MIN_SIZE = 6;
export const MAX_SIZE = 96;

// Size of text that has no size chosen, by paragraph style (matches editor.css)
export const BLOCK_SIZES = { p: 16, h1: 32, h2: 24, h3: 20 };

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
