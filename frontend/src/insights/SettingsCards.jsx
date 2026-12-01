import { useEffect, useState } from "react";
import { getPreferences, getPushStatus, getReminderSettings, savePreferences, saveReminderSettings, testPush } from "./api.js";
import { currentSubscription, disablePush, enablePush, pushSupported } from "./pushClient.js";

const OFFSET_LABELS = { 30: "30 days before", 14: "14 days before", 7: "7 days before", 3: "3 days before", 1: "1 day before", 0: "On the day" };

function Message({ message }) {
  if (!message) return null;
  return <div className={`banner t-${message.tone}`} style={{ marginTop: 12, marginBottom: 0 }}>{message.text}</div>;
}

export function RemindersCard() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    getReminderSettings()
      .then(setData)
      .catch((err) => setMessage({ tone: "danger", text: err.message }));
  }, []);

  async function save(changes) {
    const next = { ...data.settings, ...changes };
    setData((d) => ({ ...d, settings: next }));
    try {
      const saved = await saveReminderSettings(next);
      setData((d) => ({ ...d, settings: saved.settings }));
      setMessage({ tone: "ok", text: "Saved." });
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
  }

  if (!data) {
    return (
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="card-title">Reminders</h2>
        {message ? <Message message={message} /> : <p className="muted-text">Loading…</p>}
      </div>
    );
  }

  const { settings, offset_choices: choices, types } = data;
  const toggleOffset = (o) =>
    save({ offsets: settings.offsets.includes(o) ? settings.offsets.filter((x) => x !== o) : [...settings.offsets, o] });

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head">
        <h2 className="card-title">Reminders</h2>
      </div>
      <p className="muted-text">
        Reminders show under the bell in the top bar. The app checks every 30 minutes while <code>python app.py</code> is running. If it
        was off on a reminder day, you get that reminder the next time it runs. Each reminder is only sent once.
      </p>

      <fieldset className="set-group">
        <legend className="field-label">When to remind me</legend>
        {choices.map((o) => (
          <label key={o} className="check">
            <input type="checkbox" checked={settings.offsets.includes(o)} onChange={() => toggleOffset(o)} /> {OFFSET_LABELS[o]}
          </label>
        ))}
      </fieldset>

      <fieldset className="set-group">
        <legend className="field-label">What to remind me about</legend>
        {types.map(([key, label]) => (
          <label key={key} className="check">
            <input type="checkbox" checked={settings.types[key]} onChange={(e) => save({ types: { ...settings.types, [key]: e.target.checked } })} /> {label}
          </label>
        ))}
      </fieldset>

      <fieldset className="set-group">
        <legend className="field-label">How</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.channels.in_app}
            onChange={(e) => save({ channels: { ...settings.channels, in_app: e.target.checked } })}
          />{" "}
          In the app (bell icon)
        </label>
        <span className="check" style={{ cursor: "default" }}>
          Push notifications: {settings.channels.push ? "on" : "off"} (set up below)
        </span>
        <span className="check" style={{ cursor: "default" }}>
          Email: not set up yet
        </span>
      </fieldset>

      <Message message={message} />
    </div>
  );
}

export function PushCard() {
  const [status, setStatus] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function refresh() {
    try {
      setStatus(await getPushStatus());
      setSubscribed(!!(await currentSubscription()));
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function run(action, success) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      setMessage({ tone: "ok", text: success || result?.message });
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
    setBusy(false);
    refresh();
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head">
        <h2 className="card-title">Push notifications</h2>
      </div>
      <p className="muted-text">
        Pop-up notifications from your browser, even when this tab is closed. They're sent while <code>python app.py</code> is running.
      </p>

      {!pushSupported() && <div className="banner t-warn">This browser doesn't support push notifications. Try Chrome, Edge, or Firefox.</div>}
      {status && !status.available && (
        <div className="banner t-warn">
          {status.reason}
        </div>
      )}

      {status && status.available && pushSupported() && (
        <div className="set-actions">
          {subscribed ? (
            <>
              <span className="badge t-ok">On for this browser</span>
              <button className="btn btn-sm" disabled={busy} onClick={() => run(testPush)}>
                Send a test notification
              </button>
              <button className="btn btn-sm" disabled={busy} onClick={() => run(disablePush, "Push notifications are off for this browser.")}>
                Turn off
              </button>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(enablePush, "Push notifications are on for this browser.")}>
              Turn on push notifications
            </button>
          )}
        </div>
      )}

      <Message message={message} />
    </div>
  );
}

export function AchievementsCard() {
  const [enabled, setEnabled] = useState(null);

  useEffect(() => {
    getPreferences()
      .then((p) => setEnabled(p.achievements))
      .catch(() => {});
  }, []);

  async function toggle(value) {
    setEnabled(value);
    const saved = await savePreferences({ achievements: value }).catch(() => null);
    if (saved) setEnabled(saved.achievements);
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head">
        <h2 className="card-title">Achievements</h2>
      </div>
      <p className="muted-text">Small badges for milestones like your first submission. Turn them off for a plainer, more traditional look.</p>
      <label className="check">
        <input type="checkbox" checked={!!enabled} disabled={enabled === null} onChange={(e) => toggle(e.target.checked)} /> Show
        achievements on the dashboard
      </label>
    </div>
  );
}
