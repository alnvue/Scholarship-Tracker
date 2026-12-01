import { useState, useLayoutEffect } from "react";
import "./theme.css";
import { Icon, PageHead, EmptyState } from "./Parts.jsx";
import Dashboard from "./Dashboard.jsx";
import MyScholarships from "./MyScholarships.jsx";
import CalendarView from "./CalendarView.jsx";
import Essays from "./Essays.jsx";
import Settings, { THEMES, ThemeSwitcher } from "./Settings.jsx";
import { makeStyles, THEME_VARS } from "./styles.js";
import { FONTS, loadTypography, saveTypography } from "./typography.js";
import { useScholarships, loadSetting, saveSetting } from "./scholarshipUtils.js";

const ui = makeStyles();

const VIEWS = [
  { id: "dashboard", label: "Dashboard", icon: "grid" },
  { id: "scholarships", label: "My Scholarships", icon: "cap" },
  { id: "database", label: "Scholarship Database", icon: "database" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "materials", label: "Materials Library", icon: "folder" },
  { id: "research", label: "Research Hub", icon: "search" },
  { id: "analytics", label: "Analytics", icon: "chart" },
  { id: "settings", label: "Settings", icon: "sliders" },
];

const SOON = {
  database: {
    icon: "database",
    text: "Browse a shared directory of scholarships and add them to your tracker. This needs shared listings and accounts, which come next.",
  },
  research: {
    icon: "search",
    text: "A workspace for notes on sponsors, past winners, and requirements.",
  },
  analytics: {
    icon: "chart",
    text: "Charts for your application pipeline, award totals, and deadlines by month.",
  },
};

function App() {
  const [view, setView] = useState(() => {
    const saved = loadSetting("view", "dashboard");
    return VIEWS.some((v) => v.id === saved) ? saved : "dashboard";
  });
  const [theme, setTheme] = useState(() => {
    const saved = loadSetting("theme", "dark");
    return THEMES.some((t) => t.key === saved) ? saved : "dark";
  });
  const [collapsed, setCollapsed] = useState(() => loadSetting("sidebar", "open") === "collapsed");
  const [drawer, setDrawer] = useState(false);
  const [typography, setTypography] = useState(loadTypography);

  const { items, offline, reload } = useScholarships();

  // Apply the theme before the page paints, and clear settings from the old theme system
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.removeItem("themeName");
      localStorage.removeItem("customAccent");
    } catch {
      // storage unavailable, ignore
    }
  }, [theme]);

  function go(id) {
    setView(id);
    saveSetting("view", id);
    setDrawer(false);
    window.scrollTo({ top: 0 });
  }

  function chooseTheme(key) {
    setTheme(key);
    saveSetting("theme", key);
  }

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    saveSetting("sidebar", next ? "collapsed" : "open");
  }

  function changeTypography(next) {
    setTypography(next);
    saveTypography(next);
  }

  const contentWidth = typography.width >= 960 ? typography.width : 1120;
  const current = VIEWS.find((v) => v.id === view);

  const appStyle = {
    "--font": FONTS[typography.font] || FONTS["Sans-serif"],
    "--fs": `${typography.size}px`,
    "--lh": typography.lineHeight,
    "--ls": `${typography.letterSpacing}px`,
    "--ws": `${typography.wordSpacing}px`,
    "--content-w": `${contentWidth}px`,
  };

  return (
    <div className={`app${collapsed ? " collapsed" : ""}${drawer ? " drawer-open" : ""}`} style={appStyle}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <div className="brand-mark">
            <Icon name="cap" size={18} />
          </div>
          <span className="brand-name">Scholarship Tracker</span>
        </div>

        <nav>
          {VIEWS.map((v) => (
            <button
              key={v.id}
              className={`nav-item${view === v.id ? " active" : ""}`}
              onClick={() => go(v.id)}
              title={v.label}
              aria-current={view === v.id ? "page" : undefined}
            >
              <Icon name={v.icon} />
              <span className="nav-label">{v.label}</span>
            </button>
          ))}
        </nav>

        <div className="sb-foot collapse-btn">
          <button className="nav-item" onClick={toggleSidebar} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name={collapsed ? "right" : "left"} />
            <span className="nav-label">Collapse</span>
          </button>
        </div>
      </aside>

      <div className="scrim" onClick={() => setDrawer(false)} />

      <div className="main">
        <header className="topbar">
          <button className="btn btn-sm icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Icon name="menu" size={18} />
          </button>
          <span className="crumb">{current.label}</span>
          <span className="spacer" />
          <ThemeSwitcher compact value={theme} onChange={chooseTheme} />
        </header>

        <main className="page">
          {view === "dashboard" && <Dashboard items={items} offline={offline} onNavigate={go} />}
          {view === "scholarships" && <MyScholarships items={items} offline={offline} reload={reload} />}
          {view === "calendar" && <CalendarView items={items} />}
          {view === "settings" && (
            <Settings themeKey={theme} onTheme={chooseTheme} typography={typography} onTypography={changeTypography} />
          )}

          {SOON[view] && (
            <>
              <PageHead title={current.label} />
              <div className="card">
                <EmptyState icon={SOON[view].icon} title="Coming soon" text={SOON[view].text} />
              </div>
            </>
          )}

          {/* Stays loaded so an unsaved essay survives switching pages */}
          <div hidden={view !== "materials"}>
            <PageHead title="Materials Library" sub="Your essays, tagged by theme, with a writing check." />
            <Essays theme={THEME_VARS} ui={ui} />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;