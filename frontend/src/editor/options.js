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

export const PAGE_WIDTHS = [
  { label: "Narrow", value: 680 },
  { label: "Normal", value: 816 },
  { label: "Wide", value: 1000 },
];

export const TEXT_COLORS = [
  "#000000", "#434343", "#666666", "#999999",
  "#c62828", "#e65100", "#f9a825", "#2e7d32",
  "#00838f", "#1565c0", "#4527a0", "#ad1457",
];

export const HIGHLIGHT_COLORS = [
  "#fff59d", "#ffe0b2", "#ffcdd2", "#f8bbd0",
  "#e1bee7", "#bbdefb", "#b2ebf2", "#c8e6c9",
];
