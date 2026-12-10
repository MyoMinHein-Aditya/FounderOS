import { NavLink } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Menu, X } from "lucide-react";
import api from "../api/axios";
import { useMe } from "../hooks/useMe";
import { useToast } from "../context/ToastContext";
import { logout, roleOf } from "../utils/auth";
import { getErrorMessage } from "../utils/errors";

const NAV_ITEMS = {
  founder: [
    ["/dashboard", "Dashboard"],
    ["/startup", "Startups"],
    ["/goal", "Goals"],
    ["/task", "Tasks"],
    ["/kanban", "Kanban Board"],
    ["/notes", "Notes"],
    ["/documents", "Documents"],
    ["/calendar", "Calendar"],
    ["/financials", "Financials"],
    ["/crm", "CRM Pipeline"],
    ["/whiteboard", "Whiteboard"],
    ["/team", "Team"],
    ["/ai", "AI Assistant"],
    ["/audit", "Audit Log"],
    ["/settings", "Settings"]
  ],
  investor: [
    ["/investor", "Discover"],
    ["/audit", "Audit Log"],
    ["/settings", "Settings"]
  ]
};

export default function Navbar() {
  const { data: user } = useMe();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationsRef = useRef(null);

  const { data: notifications = [], error: notificationsError } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/get_unread")).data,
    refetchInterval: 60_000
  });

  const markAllRead = useMutation({
    mutationFn: async () => api.post("/notifications/read_all"),
    onSuccess: () => queryClient.setQueryData(["notifications"], []),
    onError: (err) => showToast(getErrorMessage(err, "Could not clear alerts"), "error")
  });

  useEffect(() => {
    function onPointerDown(event) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setShowNotifications(false);
      }
    }
    const open = () => setShowNotifications(true);

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("open-notifications", open);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("open-notifications", open);
    };
  }, []);

  const role = roleOf(user);
  const items = user ? NAV_ITEMS[role] : [];
  const initials = user?.name ? user.name.split(" ").filter(Boolean).map((n) => n[0]).join("").toUpperCase().slice(0, 2) : "";

  return (
    <>
      <header className="fixed top-0 inset-x-0 h-16 bg-background border-b border-border z-30 flex items-center justify-between px-3 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-4">
          <button type="button" onClick={() => setIsOpen(true)} className="icon-button" aria-label="Open menu" aria-expanded={isOpen}>
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-xl font-semibold font-heading tracking-tight">FounderOS</span>
        </div>

        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="icon-button relative"
            aria-label={notifications.length ? `Notifications, ${notifications.length} unread` : "Notifications"}
            aria-expanded={showNotifications}
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {notifications.length > 0 && <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-accent rounded-full"></span>}
          </button>

          {showNotifications && (
            <div className="absolute top-14 right-0 w-80 max-w-[calc(100vw-1.5rem)] p-4 rounded-xl bg-popover border border-border text-sm flex flex-col gap-2 shadow-lg z-50">
              <div className="flex justify-between items-center pb-3 border-b border-border">
                <span className="font-semibold">Alerts</span>
                {notifications.length > 0 && (
                  <button type="button" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending} className="text-xs text-muted-foreground hover:text-foreground cursor-pointer font-semibold">
                    Clear all
                  </button>
                )}
              </div>
              <div className="max-h-60 overflow-y-auto flex flex-col gap-2 pr-1">
                {notificationsError ? (
                  <p role="alert" className="field-error py-4 text-center">{getErrorMessage(notificationsError, "Could not load alerts")}</p>
                ) : notifications.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">No new alerts</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="p-3 rounded-lg bg-muted break-words">{n.message}</div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {isOpen && <div className="fixed inset-0 bg-foreground/40 z-40" onClick={() => setIsOpen(false)} aria-hidden="true"></div>}

      <aside
        inert={!isOpen}
        aria-label="Main menu"
        className={`fixed top-0 left-0 z-50 w-64 h-dvh bg-card border-r border-border flex flex-col p-5 transition-transform duration-300 ease-in-out ${isOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
          <span className="text-2xl font-semibold font-heading tracking-tight">FounderOS</span>
          <button type="button" className="icon-button -mr-2" onClick={() => setIsOpen(false)} aria-label="Close menu">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1">
          {items.map(([path, label]) => (
            <NavLink key={path} to={path} onClick={() => setIsOpen(false)} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 border-t border-border flex flex-col gap-3">
          {user && (
            <div className="flex items-center gap-3 px-2">
              <div className="w-10 h-10 shrink-0 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm" aria-hidden="true">
                {initials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold truncate">{user.name}</span>
                <span className="text-xs text-muted-foreground capitalize">{role}</span>
              </div>
            </div>
          )}
          <button type="button" className="nav-item" onClick={logout}>Logout</button>
        </div>
      </aside>
    </>
  );
}
