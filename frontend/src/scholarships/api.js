// Requests for My Scholarships, the Scholarship Database, and checklists
import { API_ROOT } from "../scholarshipUtils.js";

async function request(path, options = {}) {
  let response;
  try {
    const isForm = options.body instanceof FormData;
    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      headers: options.body && !isForm ? { "Content-Type": "application/json" } : undefined,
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

  if (!response.ok) {
    const error = new Error(body.error || `The server returned an error (${response.status}).`);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}

const json = (method, data) => ({ method, body: JSON.stringify(data) });

// My Scholarships
export const getScholarship = (id) => request(`/scholarships/${id}`);
export const createScholarship = (data) => request("/scholarships", json("POST", data));
export const updateScholarship = (id, data) => request(`/scholarships/${id}`, json("PUT", data));
export const setStatus = (id, status) => request(`/scholarships/${id}/status`, json("PUT", { status }));
export const deleteScholarship = (id) => request(`/scholarships/${id}`, { method: "DELETE" });

// Checklist
export const listRequirements = (id) => request(`/scholarships/${id}/requirements`);
export const addRequirement = (id, item) => request(`/scholarships/${id}/requirements`, json("POST", item));
export const updateRequirement = (itemId, changes) => request(`/requirements/${itemId}`, json("PUT", changes));
export const deleteRequirement = (itemId) => request(`/requirements/${itemId}`, { method: "DELETE" });
export const upcomingRequirements = () => request("/requirements/upcoming");
export const attachmentUrl = (itemId) => `${API_ROOT}/requirements/${itemId}/attachment`;
export function uploadAttachment(itemId, file) {
  const form = new FormData();
  form.append("file", file);
  return request(`/requirements/${itemId}/attachment`, { method: "POST", body: form });
}
export const removeAttachment = (itemId) => request(`/requirements/${itemId}/attachment`, { method: "DELETE" });

// Scholarship Database
export const createListing = (data) => request("/catalog", json("POST", data));
export const updateListing = (id, data) => request(`/catalog/${id}`, json("PUT", data));
export const deleteListing = (id) => request(`/catalog/${id}`, { method: "DELETE" });
export const setResearched = (id, researched) => request(`/catalog/${id}/researched`, json("PUT", { researched }));
export const saveListingToTracker = (id) => request(`/catalog/${id}/save`, { method: "POST" });
