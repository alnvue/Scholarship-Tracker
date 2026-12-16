// Every request the Materials Library makes to the Flask server lives here
import { API_ROOT } from "../scholarshipUtils.js";

const BASE = API_ROOT;
const SERVER_OFF = "Can't reach the server. Is python app.py running?";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      // Lets a save finish even if the tab is closed. Browsers only allow this for small requests.
      keepalive: !!options.body && options.body.length < 20000,
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new Error(SERVER_OFF);
  }
  // Vite answers 502 to 504 itself when Flask is off
  if ([502, 503, 504].includes(response.status)) throw new Error(SERVER_OFF);

  let body = {};
  try {
    body = await response.json();
  } catch {
    // some responses have no body
  }

  if (!response.ok) throw new Error(body.error || `The server returned an error (${response.status}).`);
  return body;
}

// What gets saved for each essay
export function essayPayload(essay) {
  return { title: essay.title.trim() || "Untitled essay", themes: essay.themes, content: essay.content, html: essay.html, page_numbers: essay.page_numbers ?? null };
}

export const listEssays = () => request("/essays");
export const createEssay = (essay) => request("/essays", { method: "POST", body: JSON.stringify(essayPayload(essay)) });
export const updateEssay = (id, essay) => request(`/essays/${id}`, { method: "PUT", body: JSON.stringify(essayPayload(essay)) });
export const deleteEssay = (id) => request(`/essays/${id}`, { method: "DELETE" });
export const listScholarships = () => request("/scholarships");
