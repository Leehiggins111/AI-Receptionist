import { createContext, useContext, useState } from "react";
import { ALL_DAYS } from "@/data/staff";
import type { StaffMember, WorkingDay } from "@/data/staff";
import {
  type RotaWeek, type RotaDayEntry, defaultRotaDayEntry,
} from "@/data/rota";

// ─── Context shape ────────────────────────────────────────────────────────────
interface RotaContextValue {
  rotas: RotaWeek[];
  saveRota: (rota: RotaWeek) => void;
  buildDefaultRota: (weekKey: string, staff: StaffMember[]) => RotaWeek;
}

const RotaContext = createContext<RotaContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────
export function RotaProvider({ children }: { children: React.ReactNode }) {
  const [rotas, setRotas] = useState<RotaWeek[]>([]);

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
          const entry: RotaDayEntry = avail
            ? { enabled: avail.enabled, start: avail.start, end: avail.end, lunchStart: avail.lunchStart, lunchEnd: avail.lunchEnd }
            : defaultRotaDayEntry(s.workingDays.includes(key));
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

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useRota(): RotaContextValue {
  const ctx = useContext(RotaContext);
  if (!ctx) throw new Error("useRota must be used within RotaProvider");
  return ctx;
}
