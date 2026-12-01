import { useId, useState } from "react";

// Small, dependency-free charts in one color (the theme accent).
// Values are always available as text: on the bars, in a tooltip, and in a table view.

// Rounds an axis top to a clean number: 7 -> 8, 23 -> 25, 140 -> 150
function niceMax(value) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value) * power;
  return step;
}

// A list of rows, each with a name, a bar, and the number. Good for comparing a few categories.
export function BarList({ items, max, format = (v) => v, ariaLabel }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="barlist" aria-label={ariaLabel}>
      {items.map((item) => {
        const pct = Math.max(0, Math.min(100, (item.value / top) * 100));
        return (
          <li key={item.label} className="barlist-row">
            <span className="barlist-label">{item.label}</span>
            <span className="barlist-track" role="img" aria-label={`${item.label}: ${format(item.value)}${item.sub ? `, ${item.sub}` : ""}`}>
              <span className="barlist-fill" style={{ width: `${pct}%` }} />
            </span>
            <span className="barlist-value">
              {format(item.value)}
              {item.sub && <span className="barlist-sub"> {item.sub}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Vertical columns over time. Hover or focus a column for its exact value; "Table" shows every value.
export function ColumnChart({ data, format = (v) => v, detail, ariaLabel, height = 160 }) {
  const [active, setActive] = useState(null);
  const [table, setTable] = useState(false);
  const id = useId();
  const top = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const peak = Math.max(...data.map((d) => d.value));
  // Counts are whole numbers, so skip a middle line that would land on a fraction like 0.5
  const wholeNumbers = data.every((d) => Number.isInteger(d.value));
  const ticks = wholeNumbers && !Number.isInteger(top / 2) ? [top, 0] : [top, top / 2, 0];

  return (
    <div className="colchart">
      <div className="colchart-tools">
        <button type="button" className="link-btn" onClick={() => setTable((t) => !t)} aria-expanded={table} aria-controls={id}>
          {table ? "Show chart" : "Show as table"}
        </button>
      </div>

      {table ? (
        <table className="tbl colchart-table" id={id}>
          <thead>
            <tr>
              <th>Month</th>
              <th>Value</th>
              {detail && <th>Details</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>{d.label}</td>
                <td>{format(d.value)}</td>
                {detail && <td>{detail(d)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="colchart-body" id={id} role="group" aria-label={ariaLabel}>
          <div className="colchart-axis" style={{ height }}>
            {ticks.map((t) => (
              <span key={t}>{format(Math.round(t * 10) / 10)}</span>
            ))}
          </div>
          <div className="colchart-plot" style={{ height }}>
            {ticks.map((t) => (
              <span key={t} className="colchart-grid" style={{ bottom: `${(t / top) * 100}%` }} />
            ))}
            {data.map((d, i) => {
              const pct = (d.value / top) * 100;
              const showLabel = d.value > 0 && d.value === peak;
              return (
                <div
                  key={d.label}
                  className={`colchart-slot${active === i ? " active" : ""}`}
                  tabIndex={0}
                  aria-label={`${d.label}: ${format(d.value)}${detail ? `, ${detail(d)}` : ""}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                >
                  {d.value > 0 && <span className="colchart-col" style={{ height: `${pct}%` }} />}
                  {showLabel && active !== i && (
                    <span className="colchart-cap" style={{ bottom: `calc(${pct}% + 4px)` }}>
                      {format(d.value)}
                    </span>
                  )}
                  {active === i && (
                    <span className="colchart-tip" role="tooltip" style={{ bottom: `calc(${Math.min(pct, 85)}% + 8px)` }}>
                      <strong>{format(d.value)}</strong>
                      <span>{d.label}</span>
                      {detail && <span>{detail(d)}</span>}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="colchart-labels">
            {data.map((d) => (
              <span key={d.label}>{d.short ?? d.label}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
