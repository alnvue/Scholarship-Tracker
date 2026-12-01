import { useEffect, useState } from "react";
import { Icon } from "../Parts.jsx";
import { formatDate } from "../scholarshipUtils.js";
import { getAchievements } from "./api.js";

// Earned badges and the next one to work toward. Hidden when achievements are turned off in Settings.
export default function AchievementsPanel({ signature }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    getAchievements()
      .then(setData)
      .catch(() => setData(null));
  }, [signature]);

  if (!data || !data.enabled) return null;

  const earned = data.items.filter((a) => a.earned);
  const next = data.items
    .filter((a) => !a.earned)
    .sort((a, b) => b.progress / b.target - a.progress / a.target)
    .slice(0, 2);

  return (
    <div className="card achievements">
      <div className="card-head">
        <h2 className="card-title">Achievements</h2>
        <span className="row-sub">
          {data.points} of {data.total_points} points
        </span>
      </div>

      {earned.length === 0 && <p className="muted-text">Your first badge comes with your first scholarship.</p>}
      {earned.length > 0 && (
        <ul className="ach-earned">
          {earned.map((a) => (
            <li key={a.key} title={`${a.description} Earned ${formatDate(a.earned_at.slice(0, 10))}.`}>
              <Icon name="trophy" size={14} /> {a.title}
            </li>
          ))}
        </ul>
      )}

      {next.length > 0 && (
        <div className="ach-next">
          <span className="field-label">Up next</span>
          {next.map((a) => (
            <div key={a.key} className="ach-row">
              <div className="row-between">
                <span>{a.title}</span>
                <span className="row-sub">
                  {a.progress}/{a.target}
                </span>
              </div>
              <div className="progress" role="progressbar" aria-label={a.title} aria-valuenow={a.progress} aria-valuemin="0" aria-valuemax={a.target}>
                <span style={{ width: `${(a.progress / a.target) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
