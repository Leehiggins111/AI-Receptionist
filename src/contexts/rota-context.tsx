import { createContext, useContext, useState, useEffect } from 'react';
import { ALL_DAYS } from "@/data/staff";
import type { StaffMember, WorkingDay } from "@/data/staff";
import { type RotaWeek, type RotaDayEntry } from "@/data/rota";
import { useAuth } from "@/contexts/auth-context";

interface RotaContextValue {
  rotas: RotaWeek[];
  saveRota: (rota: RotaWeek) => void;
  buildDefaultRota: (weekKey: string, staff: StaffMember[]) => RotaWeek;
}

const RotaContext = createContext<RotaContextValue | null>(null);

function rotaKey(userId: string): string {
  return `rotas-${userId}`;
}

export function RotaProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user!.id; // safe — RotaProvider only mounts inside AuthenticatedApp

  const [rotas, setRotas] = useState<RotaWeek[]>(() => {
    try {
      const raw = localStorage.getItem(rotaKey(userId));
      const parsed: RotaWeek[] = raw ? JSON.parse(raw) : [];
      return parsed;
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(rotaKey(userId), JSON.stringify(rotas));
  }, [rotas, userId]);

  const saveRota = (rota: RotaWeek) => {
    setRotas((prev) => {
      const idx = prev.findIndex((r) => r.weekKey === rota.weekKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = rota;
        return next;
      }
      return [...prev, rota];
    });
  };

  const buildDefaultRota = (weekKey: string, staff: StaffMember[]): RotaWeek => ({
    weekKey,
    status: "not_set",
    rows: staff.map((s) => ({
      staffId: s.id,
      days: Object.fromEntries(
        ALL_DAYS.map(({ key }) => {
          const avail = s.availability?.[key];
          const working = avail ? avail.enabled : s.workingDays.includes(key);
          const entry: RotaDayEntry = {
            dayType:    working ? "working" : "day_off",
            start:      avail?.start      ?? "09:00",
            end:        avail?.end        ?? "18:00",
            lunchStart: avail?.lunchStart ?? "13:00",
            lunchEnd:   avail?.lunchEnd   ?? "14:00",
          };
          return [key, entry];
        }),
      ) as Record<WorkingDay, RotaDayEntry>,
    })),
  });

  return (
    <RotaContext.Provider value={{ rotas, saveRota, buildDefaultRota }}>
      {children}
    </RotaContext.Provider>
  );
}

export function useRota(): RotaContextValue {
  const ctx = useContext(RotaContext);
  if (!ctx) throw new Error("useRota must be used within RotaProvider");
  return ctx;
}
