import axios from "axios";
import { getSession } from "../services/session.js";

// Backend base URL. Set VITE_API_URL in .env.production (e.g. your Render URL).
// Empty in dev means requests go to the same origin.
export const API_BASE_URL = (import.meta.env?.VITE_API_URL || "").replace(/\/$/, "");

const api = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 90000,
  headers: { Accept: "application/json" },
});

// Attach the signed-in user's token (only present after login).
api.interceptors.request.use((config) => {
  const session = getSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (!err.response) {
    return "Cannot reach the LeafGuard server. Check your internet connection, or try again in a minute (the free server may be waking up).";
  }
  return err.response?.data?.error || fallback;
}

export default api;
