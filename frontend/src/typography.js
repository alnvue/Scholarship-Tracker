export const FONTS = {
  Roman: '"Times New Roman", Times, serif',
  "Sans-serif": 'Inter, "Segoe UI", system-ui, -apple-system, Arial, sans-serif',
};

export const DEFAULT_TYPOGRAPHY = {
  font: "Sans-serif",
  size: 15,
  lineHeight: 1.5,
  letterSpacing: 0,
  wordSpacing: 0,
  width: 1120,
};

export function loadTypography() {
  try {
    const saved = JSON.parse(localStorage.getItem("typography") || "{}");
    return { ...DEFAULT_TYPOGRAPHY, ...saved };
  } catch {
    return DEFAULT_TYPOGRAPHY;
  }
}

export function saveTypography(value) {
  try {
    localStorage.setItem("typography", JSON.stringify(value));
  } catch {
    // storage unavailable, ignore
  }
}