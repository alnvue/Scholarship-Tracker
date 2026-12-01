// Every value points at a CSS variable defined in theme.css, so a theme change updates everything
export const THEME_VARS = {
  bg: "var(--bg)",
  card: "var(--card)",
  text: "var(--text)",
  border: "var(--border)",
  accent: "var(--accent)",
};

export function makeStyles() {
  const base = { fontFamily: "inherit", borderRadius: "var(--radius-sm)" };

  return {
    input: {
      ...base,
      display: "block",
      width: "100%",
      padding: "9px 12px",
      marginBottom: 10,
      boxSizing: "border-box",
      background: "var(--input)",
      color: "var(--text)",
      border: "1px solid var(--border)",
      fontSize: "0.92em",
    },
    label: { display: "block", fontSize: "0.82em", marginBottom: 4, color: "var(--text-2)" },
    primary: {
      ...base,
      padding: "8px 16px",
      background: "var(--accent)",
      color: "var(--on-accent)",
      border: "1px solid var(--accent)",
      cursor: "pointer",
      fontWeight: 600,
      fontSize: "0.9em",
    },
    small: {
      ...base,
      padding: "5px 12px",
      background: "var(--card)",
      color: "var(--text)",
      border: "1px solid var(--border)",
      cursor: "pointer",
      fontSize: "0.85em",
    },
    card: {
      background: "var(--card)",
      border: "1px solid var(--border)",
      borderRadius: "var(--radius)",
      boxShadow: "var(--shadow)",
      padding: 18,
      marginBottom: 16,
    },
  };
}