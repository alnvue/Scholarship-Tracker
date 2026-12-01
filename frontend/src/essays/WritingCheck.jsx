const TYPE_TONES = { spelling: "t-danger", grammar: "t-warn", style: "t-info" };

// Lists the problems the rule-based checker found, with Show and Fix buttons
export default function WritingCheck({ text, issues, fixes, onShow, onFix, onFixAll }) {
  return (
    <div className="card lib-card">
      <div className="card-head">
        <h2 className="card-title">Writing check ({issues.length})</h2>
        {fixes.length > 0 && (
          <button className="btn btn-sm" onClick={onFixAll}>
            Fix all ({fixes.length})
          </button>
        )}
      </div>

      {text.trim() === "" && <p className="muted-text">Start writing and suggestions will show up here.</p>}
      {text.trim() !== "" && issues.length === 0 && <p className="muted-text">No problems found. Still give it a careful read.</p>}

      {issues.slice(0, 40).map((issue, i) => (
        <div key={`${issue.start}-${i}`} className="row">
          <div className="row-main">
            <span className={`badge ${TYPE_TONES[issue.type] || "t-muted"}`} style={{ marginRight: 8, textTransform: "capitalize" }}>
              {issue.type}
            </span>
            {issue.message}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn btn-sm" onClick={() => onShow(issue)}>
              Show
            </button>
            {issue.replacement !== undefined && (
              <button className="btn btn-sm" onClick={() => onFix(issue)}>
                Fix
              </button>
            )}
          </div>
        </div>
      ))}
      {issues.length > 40 && <p className="muted-text">Showing the first 40. Fix some, and the rest will appear.</p>}

      <p className="muted-text" style={{ margin: "10px 0 0" }}>
        This is a simple rule-based checker, not a full grammar tool. Your browser's red squiggles also work in the editor.
      </p>
    </div>
  );
}
