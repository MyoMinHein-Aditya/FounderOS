import { getToken } from "./auth";

export function wsUrl() {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";
  const base = import.meta.env.VITE_WS_URL || `${apiUrl.replace(/\/+$/, "").replace(/^http/, "ws")}/ws`;
  return base;
}

// Opens an authenticated socket and returns a function that closes it.
export function openSocket(onData) {
  const token = getToken();
  if (!token || typeof WebSocket === "undefined") return () => {};
  const socket = new WebSocket(wsUrl());
  // Authenticate in the first message so the token never appears in a URL or a log.
  socket.onopen = () => socket.send(token);
  socket.onmessage = (event) => {
    let data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return; // non-JSON frames are not notifications
    }
    onData(data);
  };
  return () => socket.close();
}
