/**
 * API client (axios) - all calls go through this module.
 * Reads REACT_APP_BACKEND_URL from env. Sends cookies for auth.
 */
import axios from "axios";
import { toast } from "sonner";

const BASE = (process.env.REACT_APP_BACKEND_URL || "http://localhost:8000").replace(/\/api$/, "");
export const API = `${BASE}/api`;

const client = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Attach token from localStorage as fallback (cookie is primary)
client.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("cs_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const tokenBefore = localStorage.getItem("cs_token");
      localStorage.removeItem("cs_token");
      
      if (tokenBefore) {
        window.dispatchEvent(new Event("auth_unauthorized"));
        if (!err.config?.hideToast && !window.__has_shown_401__) {
          toast.error("Session expired. Please log in again.");
          window.__has_shown_401__ = true;
          setTimeout(() => { window.__has_shown_401__ = false; }, 3000);
        }
      }
      return Promise.reject(err);
    }

    const friendlyMsg = getFriendlyErrorMessage(err);
    console.error("API Error:", err.response?.status, friendlyMsg);
    
    if (!err.config?.hideToast) {
       toast.error(friendlyMsg);
    }
    
    return Promise.reject(err);
  }
);

function getFriendlyErrorMessage(err) {
  const status = err.response?.status;
  const serverMsg = err.response?.data?.message || err.response?.data?.detail;
  
  if (serverMsg) {
    return fmtError(serverMsg);
  }
  
  switch (status) {
    case 400:
      return "Bad request. Please verify the input values.";
    case 403:
      return "Access denied. You do not have permission to perform this action.";
    case 404:
      return "Requested resource not found.";
    case 409:
      return "Conflict. This record already exists.";
    case 422:
      return "Validation error. Please check your inputs.";
    case 500:
      return "Internal server error. Please try again later.";
    default:
      return err.message || "An unexpected error occurred.";
  }
}

export default client;

// Indian Rupee formatter — uses en-IN locale (₹1,89,999.00 style grouping)
export function inr(n) {
  const num = typeof n === "number" ? n : parseFloat(n || 0);
  if (!isFinite(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(num);
}

export function fmtError(detail) {
  if (detail == null) return "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}
