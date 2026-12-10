import axios from "axios";
import { getToken, clearToken } from "../utils/auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000"
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (import.meta.env.DEV) {
    config.metadata = { startTime: new Date().getTime() };
    const traceId = Math.random().toString(36).substring(2, 9);
    config.headers["X-Trace-Id"] = traceId;
  }

  return config;
});

// A rejected login is a form error, not an expired session.
export function isSessionExpired(error) {
  const url = error?.config?.url || "";
  return error?.response?.status === 401 && !/\/auth\/(login|register)/.test(url);
}

api.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV && response.config.metadata) {
      const duration = new Date().getTime() - response.config.metadata.startTime;
      const traceId = response.config.headers["X-Trace-Id"];

      fetch("/__brain_webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traceId,
          source: "frontend",
          target: response.config.url,
          type: "API_CALL",
          duration,
          status: response.status
        })
      }).catch(() => {}); // dev-only tracing, never affects the request
    }
    return response;
  },
  (error) => {
    if (isSessionExpired(error)) {
      clearToken();
      window.location.href = "/";
    }
    return Promise.reject(error);
  }
);

export default api;
