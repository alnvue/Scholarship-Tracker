// Text settings for the essay document only. The rest of the tracker uses fixed styles in theme.css.
export const FONTS = {
  Roman: '"Times New Roman", Times, serif',
  "Sans-serif": 'Inter, "Segoe UI", system-ui, -apple-system, Arial, sans-serif',
};

export const PAGE_WIDTHS = [
  ["Narrow", 680],
  ["Normal", 816],
  ["Wide", 1000],
];

export const LINE_SPACINGS = [
  ["Single", 1],
  ["1.15", 1.15],
  ["1.5", 1.5],
  ["Double", 2],
];

export const DEFAULT_TYPOGRAPHY = {
  font: "Sans-serif",
  size: 16,
  lineHeight: 1.15,
  letterSpacing: 0,
  wordSpacing: 0,
  width: 816,
};

const KEY = "essayTypography";

export function loadTypography() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    const value = { ...DEFAULT_TYPOGRAPHY, ...saved };
    if (!PAGE_WIDTHS.some(([, w]) => w === value.width)) value.width = DEFAULT_TYPOGRAPHY.width;
    return value;
  } catch {
    return DEFAULT_TYPOGRAPHY;
  }
}

export function saveTypography(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
    localStorage.removeItem("typography"); // old app-wide setting
  } catch {
    // storage unavailable, ignore
  }
}

// Styles for the essay page itself
export function pageStyle(t) {
  return {
    fontFamily: FONTS[t.font] || FONTS["Sans-serif"],
    fontSize: `${t.size}px`,
    lineHeight: t.lineHeight,
    letterSpacing: `${t.letterSpacing}px`,
    wordSpacing: `${t.wordSpacing}px`,
  };
}
