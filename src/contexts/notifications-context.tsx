import { createContext, useContext, useState, useCallback, useEffect } from "react";
import type { StaffNotification } from "@/data/notifications";

const LS_KEY = "notifications";

interface NotificationsContextValue {
  notifications: StaffNotification[];
  unreadCount:   number;
  addNotifications: (notifs: StaffNotification[]) => void;
  markRead:      (id: string) => void;
  markAllRead:   () => void;
  clearAll:      () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<StaffNotification[]>(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      const parsed: StaffNotification[] = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return [];
  });

  // Persist to localStorage whenever notifications change
  useEffect(() => {
    localStorage.setItem(LS_KEY, JSON.stringify(notifications));
  }, [notifications]);

  const addNotifications = useCallback((notifs: StaffNotification[]) => {
    setNotifications((prev) => [...notifs, ...prev]);
  }, []);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => n.id === id ? { ...n, status: "read" as const, readAt: new Date().toISOString() } : n),
    );
  }, []);

  const markAllRead = useCallback(() => {
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => n.status === "unread" ? { ...n, status: "read" as const, readAt: now } : n),
    );
  }, []);

  const clearAll = useCallback(() => setNotifications([]), []);

  const unreadCount = notifications.filter((n) => n.status === "unread").length;

  return (
    <NotificationsContext.Provider value={{ notifications, unreadCount, addNotifications, markRead, markAllRead, clearAll }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
