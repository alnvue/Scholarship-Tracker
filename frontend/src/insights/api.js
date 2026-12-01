// Requests for reminders, notifications, push, analytics, achievements, and the Research Hub
import { API_ROOT } from "../scholarshipUtils.js";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is python app.py running?");
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    // no body
  }
  if (!response.ok) throw new Error(body.error || `The server returned an error (${response.status}).`);
  return body;
}

const send = (method, data) => ({ method, body: data === undefined ? undefined : JSON.stringify(data) });

export const getNotifications = () => request("/notifications");
export const markRead = (id) => request(`/notifications/${id}/read`, { method: "POST" });
export const markAllRead = () => request("/notifications/read-all", { method: "POST" });
export const dismissNotification = (id) => request(`/notifications/${id}`, { method: "DELETE" });
export const checkReminders = () => request("/reminders/check", { method: "POST" });

export const getReminderSettings = () => request("/settings/reminders");
export const saveReminderSettings = (settings) => request("/settings/reminders", send("PUT", settings));
export const getPreferences = () => request("/settings/preferences");
export const savePreferences = (prefs) => request("/settings/preferences", send("PUT", prefs));

export const getPushStatus = () => request("/push/status");
export const subscribePush = (subscription) => request("/push/subscribe", send("POST", { subscription }));
export const unsubscribePush = (endpoint) => request("/push/unsubscribe", send("POST", { endpoint }));
export const testPush = () => request("/push/test", { method: "POST" });

export const getAnalytics = () => request("/analytics");
export const reportCsvUrl = `${API_ROOT}/reports/scholarships.csv`;
export const getAchievements = () => request("/achievements");

export const getResources = () => request("/resources");
export const addResource = (data) => request("/resources", send("POST", data));
export const updateResource = (id, data) => request(`/resources/${id}`, send("PUT", data));
export const deleteResource = (id) => request(`/resources/${id}`, { method: "DELETE" });
