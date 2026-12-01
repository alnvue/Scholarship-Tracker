import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../Parts.jsx";
import { checkReminders, dismissNotification, getNotifications, markAllRead, markRead } from "./api.js";

const KIND_LABELS = {
  deadline: "Deadline",
  requirement: "Requirement",
  recommendation: "Recommendation",
  essay: "Essay",
  submission: "Submission",
  announcement: "Announcement",
  follow_up: "Follow-up",
  achievement: "Achievement",
};

function timeAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// The bell in the top bar: in-app reminders and achievements
export default function NotificationBell({ onOpenScholarship }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [offline, setOffline] = useState(false);
  const wrap = useRef(null);

  const load = useCallback(async () => {
    try {
      const data = await getNotifications();
      setItems(data.items);
      setUnread(data.unread);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  // Check for due reminders when the app opens, then refresh the list every minute
  useEffect(() => {
    checkReminders()
      .catch(() => {})
      .finally(load);
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openItem(n) {
    if (!n.read_at) await markRead(n.id).catch(() => {});
    setOpen(false);
    load();
    if (n.scholarship_id) onOpenScholarship(n.scholarship_id);
  }

  return (
    <div className="bell" ref={wrap}>
      <button
        type="button"
        className="btn btn-sm icon-btn bell-btn"
        onClick={() => {
          setOpen((v) => !v);
          load();
        }}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        title="Notifications"
      >
        <Icon name="bell" size={17} />
        {unread > 0 && <span className="bell-count">{unread > 99 ? "99+" : unread}</span>}
      </button>

      {open && (
        <div className="bell-pop" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="link-btn" onClick={() => markAllRead().then(load)}>
                Mark all read
              </button>
            )}
          </div>
          {offline && <p className="muted-text bell-empty">Can't reach the server.</p>}
          {!offline && items.length === 0 && (
            <p className="muted-text bell-empty">No reminders yet. They'll appear here as deadlines and due dates get close.</p>
          )}
          <ul className="bell-list">
            {items.map((n) => (
              <li key={n.id} className={n.read_at ? "" : "unread"}>
                <button type="button" className="bell-item" onClick={() => openItem(n)}>
                  <span className="bell-kind">
                    {KIND_LABELS[n.kind] || "Reminder"} · {timeAgo(n.created_at)}
                  </span>
                  <span className="bell-title">{n.title}</span>
                  {n.body && <span className="bell-body">{n.body}</span>}
                </button>
                <button type="button" className="bell-dismiss" aria-label="Dismiss" title="Dismiss" onClick={() => dismissNotification(n.id).then(load)}>
                  <Icon name="x" size={13} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
