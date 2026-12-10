import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } }
})

ReactDOM.createRoot(
  document.getElementById('root')
).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
)

// Remove service workers, caches and the offline queue left by earlier versions.
localStorage.removeItem("founderos_offline_queue");
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
    .catch((err) => console.error("Service worker cleanup failed:", err));
}
if ("caches" in window) {
  caches.keys()
    .then((names) => Promise.all(names.map((name) => caches.delete(name))))
    .catch((err) => console.error("Cache cleanup failed:", err));
}
