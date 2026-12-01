import { PageHead } from "./Parts.jsx";
import { RemindersCard, PushCard, AchievementsCard } from "./insights/SettingsCards.jsx";

export const THEMES = [
  { key: "light", name: "Light" },
  { key: "dark", name: "Dark" },
  { key: "ocean", name: "Ocean" },
  { key: "forest", name: "Forest" },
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

function Settings({ themeKey, onTheme, onNavigate }) {
  return (
    <>
      <PageHead title="Settings" sub="Theme, reminders, notifications, and achievements." />

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <h2 className="card-title">Theme</h2>
        </div>
        <ThemeSwitcher value={themeKey} onChange={onTheme} />
      </div>

      <RemindersCard />
      <PushCard />
      <AchievementsCard />

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">Essay text</h2>
        </div>
        <p className="muted-text">
          Font, size, and spacing now live in the essay document, so they only change your essay and not the rest of the tracker.
        </p>
        <button className="btn btn-sm" onClick={() => onNavigate("materials")}>
          Open Materials Library
        </button>
      </div>
    </>
  );
}

export default Settings;