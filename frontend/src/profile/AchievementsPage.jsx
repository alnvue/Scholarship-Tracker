import { useCallback, useEffect, useState } from "react";
import { Icon, PageHead } from "../Parts.jsx";
import { formatDate } from "../scholarshipUtils.js";
import { checkReminders, getAchievements, savePreferences } from "../insights/api.js";
import { getShop } from "./api.js";
import Coins from "./Coins.jsx";

const amount = (a, n) => (a.key === "won_5000" ? `$${n.toLocaleString("en-US")}` : n);

export default function AchievementsPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [coins, setCoins] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      await checkReminders().catch(() => {}); // counts anything you've just earned
      const [list, shop] = await Promise.all([getAchievements(), getShop()]);
      setData(list);
      setCoins(shop.coins);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function turnOn() {
    await savePreferences({ achievements: true }).catch(() => {});
    load();
  }

  const items = data ? [...data.items].sort((a, b) => a.earned - b.earned || b.progress / b.target - a.progress / a.target) : [];
  const earned = items.filter((a) => a.earned).length;

  return (
    <>
      <PageHead title="Achievements" sub="Earn coins by working on your scholarships, then spend them in the shop.">
        {coins !== null && <Coins amount={coins} large />}
        <button className="btn btn-primary" onClick={() => onNavigate("shop")}>
          <Icon name="bag" size={16} /> Open shop
        </button>
      </PageHead>

      {error && <div className="banner t-danger">{error}</div>}
      {data && !data.enabled && (
        <div className="banner t-warn ach-off">
          <span>Achievements are turned off, so you aren't earning coins right now.</span>
          <button className="btn btn-sm" onClick={turnOn}>
            Turn on
          </button>
        </div>
      )}

      {data && (
        <>
          <p className="muted-text">
            {earned} of {items.length} earned · {data.points} of {data.total_points} coins collected
          </p>
          <div className="ach-grid">
            {items.map((a) => (
              <article key={a.key} className={`card ach-card${a.earned ? " earned" : ""}`}>
                <div className="ach-medal">
                  <Icon name={a.earned ? "trophy" : "lock"} size={20} />
                </div>
                <div className="ach-body">
                  <h3>{a.title}</h3>
                  <p className="row-sub">{a.description}</p>
                  {a.earned ? (
                    <span className="ach-done">Earned {formatDate(a.earned_at.slice(0, 10))}</span>
                  ) : (
                    <>
                      <div className="progress" role="progressbar" aria-label={a.title} aria-valuenow={a.progress} aria-valuemin="0" aria-valuemax={a.target}>
                        <span style={{ width: `${(a.progress / a.target) * 100}%` }} />
                      </div>
                      <span className="row-sub">
                        {amount(a, a.progress)} of {amount(a, a.target)}
                      </span>
                    </>
                  )}
                </div>
                <Coins amount={a.points} />
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
