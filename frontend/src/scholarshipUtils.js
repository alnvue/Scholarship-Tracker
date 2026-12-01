import { useState, useEffect, useCallback } from "react";

export const API_ROOT = "http://127.0.0.1:5000/api";
export const API = `${API_ROOT}/scholarships`;

export const STATUSES = ["Not Started", "In Progress", "Applied", "Submitted", "Awarded", "Not Selected"];
export const SUBMITTED_STATUSES = ["Submitted", "Awarded", "Not Selected"];
export const DECIDED_STATUSES = ["Awarded", "Not Selected"];

const PROGRESS = { "Not Started": 0, "In Progress": 35, Applied: 70, Submitted: 100, Awarded: 100, "Not Selected": 100 };
const TONES = { "Not Started": "muted", "In Progress": "warn", Applied: "info", Submitted: "ok", Awarded: "ok", "Not Selected": "danger" };

export function progressFor(status) {
  return PROGRESS[status] ?? 0;
}

export function statusTone(status) {
  return TONES[status] || "muted";
}

export function loadSetting(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable, ignore
  }
}

export function parseDate(str) {
  const [year, month, day] = String(str).split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function daysFromToday(str) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(str) - today) / 86400000);
}

export function plural(n) {
  return n === 1 ? "1 day" : `${n} days`;
}

export function formatDate(str) {
  if (!str) return "No date";
  return parseDate(str).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export function windowStatus(s) {
  if (!s.deadline) return { label: "No deadline", tone: "muted" };

  if (s.open_date && daysFromToday(s.open_date) > 0) {
    return { label: `Opens in ${plural(daysFromToday(s.open_date))}`, tone: "warn" };
  }

  const left = daysFromToday(s.deadline);

  if (left < 0) return { label: "Closed", tone: "muted" };
  if (left === 0) return { label: "Closes today", tone: "danger" };
  if (left <= 7) return { label: `Closes in ${plural(left)}`, tone: "danger" };
  return { label: `Closes in ${plural(left)}`, tone: "ok" };
}

// One shared loader: fetches on start, every 5 seconds, and when you return to the tab
export function useScholarships() {
  const [items, setItems] = useState([]);
  const [offline, setOffline] = useState(false);

  const reload = useCallback(() => {
    fetch(API)
      .then((response) => response.json())
      .then((data) => {
        setItems(Array.isArray(data) ? data : []);
        setOffline(false);
      })
      .catch(() => setOffline(true));
  }, []);

  useEffect(() => {
    reload();

    const timer = setInterval(reload, 5000);
    window.addEventListener("focus", reload);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);

  return { items, offline, reload };
}