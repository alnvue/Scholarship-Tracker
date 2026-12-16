// Requests for the profile, private details, picture, and shop
import { API_ROOT } from "../scholarshipUtils.js";

async function request(path, method = "GET", data) {
  const isFile = data instanceof FormData;
  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      method,
      headers: data && !isFile ? { "Content-Type": "application/json" } : undefined,
      body: data ? (isFile ? data : JSON.stringify(data)) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is python app.py running?");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `The server returned an error (${response.status}).`);
  return body;
}

export const getProfile = () => request("/profile");
export const saveProfile = (data) => request("/profile", "PUT", data);
export const getPrivate = () => request("/profile/private");
export const savePrivate = (data) => request("/profile/private", "PUT", data);
export const removePhoto = () => request("/profile/photo", "DELETE");
export function uploadPhoto(blob) {
  const form = new FormData();
  form.append("photo", blob, "photo.jpg");
  return request("/profile/photo", "POST", form);
}

export const getShop = () => request("/shop");
export const buyItem = (item) => request("/shop/buy", "POST", { item });
export const chooseLook = (look) => request("/profile/look", "PUT", look);
