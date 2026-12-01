import { useCallback, useState, useLayoutEffect } from "react";
import "./theme.css";
import "./scholarships/scholarships.css";
import { Icon, PageHead } from "./Parts.jsx";
import Dashboard from "./Dashboard.jsx";
import MyScholarships from "./MyScholarships.jsx";
import DatabasePage from "./scholarships/DatabasePage.jsx";
import GlobalSearch from "./scholarships/GlobalSearch.jsx";
import NotificationBell from "./insights/NotificationBell.jsx";
import AnalyticsPage from "./insights/AnalyticsPage.jsx";
import ResearchHub from "./insights/ResearchHub.jsx";
import "./insights/insights.css";
import CalendarView from "./CalendarView.jsx";
import Essays from "./Essays.jsx";
import Settings, { THEMES, ThemeSwitcher } from "./Settings.jsx";
import { makeStyles, THEME_VARS } from "./styles.js";
import { useScholarships, useCatalog, loadSetting, saveSetting } from "./scholarshipUtils.js";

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

  const { items, offline, reload } = useScholarships();
  const catalog = useCatalog();

  // What a page should open or search for when you arrive from somewhere else
  const [focus, setFocus] = useState({ view: null, id: null });
  const [query, setQuery] = useState({ view: null, q: "" });
  const clearFocus = useCallback(() => setFocus({ view: null, id: null }), []);

  // Clicking a push notification opens the app at /?scholarship=12. Show that scholarship.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("scholarship"));
    if (id) {
      setView("scholarships");
      setFocus({ view: "scholarships", id });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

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

  function go(id, options = {}) {
    setView(id);
    saveSetting("view", id);
    setDrawer(false);
    if (options.focusId != null) setFocus({ view: id, id: options.focusId });
    // A search carried over from somewhere else applies once; plain navigation starts fresh
    setQuery(options.q !== undefined ? { view: id, q: options.q } : { view: null, q: "" });
    window.scrollTo({ top: 0 });
  }

  function openFromSearch(kind, id) {
    if (kind === "tracker") go("scholarships", { focusId: id });
    else go("database", { focusId: id });
  }

  function openInTracker(id) {
    reload();
    go("scholarships", { focusId: id });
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

  const current = VIEWS.find((v) => v.id === view);

  return (
    <div className={`app${collapsed ? " collapsed" : ""}${drawer ? " drawer-open" : ""}`}>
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
          <GlobalSearch items={items} listings={catalog.listings} onOpen={openFromSearch} onSearchPage={(page, q) => go(page, { q })} />
          <NotificationBell onOpenScholarship={(id) => go("scholarships", { focusId: id })} />
          <ThemeSwitcher compact value={theme} onChange={chooseTheme} />
        </header>

        <main className="page">
          {view === "dashboard" && <Dashboard items={items} offline={offline} onNavigate={go} />}
          {view === "scholarships" && (
            <MyScholarships
              items={items}
              offline={offline}
              reload={() => {
                reload();
                catalog.reload();
              }}
              listings={catalog.listings}
              focusId={focus.view === "scholarships" ? focus.id : null}
              onFocusDone={clearFocus}
              initialQuery={query.view === "scholarships" ? query.q : ""}
              onNavigate={go}
            />
          )}
          {view === "database" && (
            <DatabasePage
              listings={catalog.listings}
              offline={catalog.offline}
              reload={catalog.reload}
              reloadTracker={reload}
              initialQuery={query.view === "database" ? query.q : ""}
              focusId={focus.view === "database" ? focus.id : null}
              onFocusDone={clearFocus}
              onOpenTracker={openInTracker}
            />
          )}
          {view === "calendar" && <CalendarView items={items} />}
          {view === "analytics" && <AnalyticsPage itemsSignature={items.map((s) => `${s.id}:${s.status}:${s.req_done}`).join(",")} />}
          {view === "research" && <ResearchHub />}
          {view === "settings" && (
            <Settings themeKey={theme} onTheme={chooseTheme} onNavigate={go} />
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