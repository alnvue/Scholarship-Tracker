import { FONTS, DEFAULT_TYPOGRAPHY } from "./typography.js";
import { PageHead } from "./Parts.jsx";

export const THEMES = [
  { key: "light", name: "Light" },
  { key: "dark", name: "Dark" },
  { key: "ocean", name: "Ocean" },
  { key: "forest", name: "Forest" },
];

const WIDTHS = [
  ["Compact", 960],
  ["Comfortable", 1120],
  ["Wide", 1320],
];

// Each button carries its own data-theme, so it previews its own colors
export function ThemeSwitcher({ value, onChange, compact }) {
  if (compact) {
    return (
      <div className="theme-dots" role="radiogroup" aria-label="Theme">
        {THEMES.map((t) => (
          <button
            key={t.key}
            type="button"
            role="radio"
            aria-checked={value === t.key}
            aria-label={`${t.name} theme`}
            title={`${t.name} theme`}
            data-theme={t.key}
            className={`theme-dot${value === t.key ? " active" : ""}`}
            onClick={() => onChange(t.key)}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="theme-chips" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (
        <button
          key={t.key}
          type="button"
          role="radio"
          aria-checked={value === t.key}
          data-theme={t.key}
          className={`theme-chip${value === t.key ? " active" : ""}`}
          onClick={() => onChange(t.key)}
        >
          <span className="sw" />
          {t.name}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <label className="field">
      <span className="field-label">
        {label}: {value}
        {unit}
      </span>
      <input className="range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Settings({ themeKey, onTheme, typography, onTypography }) {
  const set = (key, value) => onTypography({ ...typography, [key]: value });
  const width = typography.width >= 960 ? typography.width : 1120;

  return (
    <>
      <PageHead title="Settings" sub="Theme and text preferences are saved in this browser." />

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <h2 className="card-title">Theme</h2>
        </div>
        <ThemeSwitcher value={themeKey} onChange={onTheme} />
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">Text</h2>
        </div>

        <div className="field">
          <span className="field-label">Font</span>
          <div className="segmented" role="group" aria-label="Font" style={{ alignSelf: "flex-start" }}>
            {Object.keys(FONTS).map((name) => (
              <button
                key={name}
                type="button"
                className={typography.font === name ? "active" : ""}
                style={{ fontFamily: FONTS[name] }}
                onClick={() => set("font", name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="preview">
          <strong>Preview</strong>
          <p style={{ margin: "6px 0 0" }}>
            Leading the robotics team taught me that a good leader listens first. Every Saturday, I volunteered at the community center, and
            those mornings shaped the career I want to build.
          </p>
        </div>

        <Slider label="Text size" value={typography.size} min={12} max={22} step={1} unit="px" onChange={(v) => set("size", v)} />
        <Slider label="Line spacing" value={typography.lineHeight} min={1.2} max={2.4} step={0.1} unit="" onChange={(v) => set("lineHeight", v)} />
        <Slider label="Letter spacing" value={typography.letterSpacing} min={0} max={3} step={0.5} unit="px" onChange={(v) => set("letterSpacing", v)} />
        <Slider label="Word spacing" value={typography.wordSpacing} min={0} max={10} step={1} unit="px" onChange={(v) => set("wordSpacing", v)} />

        <div className="field">
          <span className="field-label">Page width</span>
          <div className="segmented" role="group" aria-label="Page width" style={{ alignSelf: "flex-start" }}>
            {WIDTHS.map(([name, value]) => (
              <button key={name} type="button" className={width === value ? "active" : ""} onClick={() => set("width", value)}>
                {name}
              </button>
            ))}
          </div>
        </div>

        <button className="btn btn-sm" onClick={() => onTypography(DEFAULT_TYPOGRAPHY)}>
          Reset text settings
        </button>
      </div>
    </>
  );
}

export default Settings;