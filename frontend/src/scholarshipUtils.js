import { useState, useEffect, useCallback } from "react";

// Vite forwards /api to Flask (see vite.config.js), so requests stay on the app's own address
export const API_ROOT = "/api";
export const API = `${API_ROOT}/scholarships`;

// The five stages of an application, in order. Every page uses these, so labels stay consistent.
export const STATUSES = ["Researched", "In Progress", "Submitted", "Awarded", "Declined"];
export const SUBMITTED_STATUSES = ["Submitted", "Awarded", "Declined"];
export const DECIDED_STATUSES = ["Awarded", "Declined"];

// Labels from older versions of the app, in case an old record still has one
const OLD_STATUS = { "Not Started": "Researched", Applied: "Submitted", "Not Selected": "Declined" };
export const normalizeStatus = (status) => OLD_STATUS[status] || (STATUSES.includes(status) ? status : "Researched");

const STATUS_PROGRESS = { Researched: 0, "In Progress": 50, Submitted: 100, Awarded: 100, Declined: 100 };
const TONES = { Researched: "muted", "In Progress": "warn", Submitted: "info", Awarded: "ok", Declined: "danger" };

// How far along an application is. Uses the checklist when there is one.
export function progressFor(s) {
  const status = normalizeStatus(typeof s === "string" ? s : s.status);
  if (typeof s === "object" && s.req_total > 0 && !SUBMITTED_STATUSES.includes(status)) {
    return Math.round((s.req_done / s.req_total) * 100);
  }
  return STATUS_PROGRESS[status] ?? 0;
}

export function statusTone(status) {
  return TONES[normalizeStatus(status)] || "muted";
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

// The Scholarship Database listings. Loads on start and when you come back to the tab.
export function useCatalog() {
  const [listings, setListings] = useState([]);
  const [offline, setOffline] = useState(false);

  const reload = useCallback(() => {
    fetch(`${API_ROOT}/catalog`)
      .then((response) => response.json())
      .then((data) => {
        setListings(Array.isArray(data) ? data : []);
        setOffline(false);
      })
      .catch(() => setOffline(true));
  }, []);

  useEffect(() => {
    reload();
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);

  return { listings, offline, reload };
}

// One shared loader: fetches on start, every 5 seconds, and when you return to the tab
export function useScholarships() {
  const [items, setItems] = useState([]);
  const [offline, setOffline] = useState(false);

  const reload = useCallback(() => {
    fetch(API)
      .then((response) => response.json())
      .then((data) => {
        setItems(Array.isArray(data) ? data.map((s) => ({ ...s, status: normalizeStatus(s.status) })) : []);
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