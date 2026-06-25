import { createContext, useContext, useState } from "react";
import type { WorkingDay } from "@/data/staff";
import type { DayType } from "@/data/rota";
import { getWeekKey } from "@/data/rota";
import { useStaff } from "./staff-context";
import { useRota } from "./rota-context";
import {
  type TimeOffRecord,
  type ApprovalStatus,
  DEMO_TIME_OFF,
  recordCoversDate,
  timeOffTypeToRotaDayType,
  HOLIDAY_ALLOWANCE,
  countDays,
} from "@/data/time-off";

// Sunday = 0 … Saturday = 6
const DOW_TO_WORKING_DAY: WorkingDay[] = [
  "sunday", "monday", "tuesday", "wednesday",
  "thursday", "friday", "saturday",
];

// ─── Context shape ────────────────────────────────────────────────────────────

interface TimeOffContextValue {
  records: TimeOffRecord[];
  getRecordsForStaff: (staffId: number) => TimeOffRecord[];
  isOnApprovedLeave: (staffId: number, dateStr: string) => TimeOffRecord | null;
  saveRecord: (record: TimeOffRecord, prevApprovalStatus?: ApprovalStatus) => void;
  deleteRecord: (id: string) => void;
  approveRecord: (id: string) => void;
  rejectRecord:  (id: string) => void;
  duplicateRecord: (id: string) => void;
  getHolidayStats: (staffId: number) => { used: number; remaining: number; allowance: number };
}

const TimeOffContext = createContext<TimeOffContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function TimeOffProvider({ children }: { children: React.ReactNode }) {
  const { staff } = useStaff();
  const { rotas, saveRota, buildDefaultRota } = useRota();
  const [records, setRecords] = useState<TimeOffRecord[]>(DEMO_TIME_OFF);

  // ── Rota integration ─────────────────────────────────────────────────────
  function updateRotaForApproval(record: TimeOffRecord) {
    const rotaDayType = timeOffTypeToRotaDayType(record.type) as DayType;
    const start = new Date(record.startDate);
    const end   = new Date(record.endDate);

    // Collect dates grouped by ISO week key
    const weekDateMap = new Map<string, Date[]>();
    const d = new Date(start);
    while (d <= end) {
      const wk = getWeekKey(d);
      if (!weekDateMap.has(wk)) weekDateMap.set(wk, []);
      weekDateMap.get(wk)!.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }

    for (const [weekKey, dates] of weekDateMap) {
      const existing = rotas.find(r => r.weekKey === weekKey);
      const rota = existing
        ? { ...existing, rows: existing.rows.map(r => ({ ...r, days: { ...r.days } })) }
        : buildDefaultRota(weekKey, staff);

      const updatedRows = rota.rows.map(row => {
        if (row.staffId !== record.staffId) return row;
        const updatedDays = { ...row.days };
        for (const date of dates) {
          const dayKey = DOW_TO_WORKING_DAY[date.getDay()];
          updatedDays[dayKey] = { ...updatedDays[dayKey], dayType: rotaDayType };
        }
        return { ...row, days: updatedDays };
      });

      saveRota({ ...rota, rows: updatedRows });
    }
  }

  // ── CRUD ─────────────────────────────────────────────────────────────────

  /**
   * Upsert a record. Pass the previous approvalStatus so the context can
   * trigger a rota update when the status newly becomes "approved".
   */
  const saveRecord = (record: TimeOffRecord, prevApprovalStatus?: ApprovalStatus) => {
    setRecords(prev => {
      const exists = prev.find(r => r.id === record.id);
      return exists
        ? prev.map(r => r.id === record.id ? record : r)
        : [...prev, record];
    });
    if (record.approvalStatus === "approved" && prevApprovalStatus !== "approved") {
      updateRotaForApproval(record);
    }
  };

  const deleteRecord = (id: string) =>
    setRecords(prev => prev.filter(r => r.id !== id));

  const approveRecord = (id: string) => {
    const record = records.find(r => r.id === id);
    if (!record || record.approvalStatus === "approved") return;
    const approved: TimeOffRecord = { ...record, approvalStatus: "approved" };
    setRecords(prev => prev.map(r => r.id === id ? approved : r));
    updateRotaForApproval(approved);
  };

  const rejectRecord = (id: string) =>
    setRecords(prev => prev.map(r =>
      r.id === id ? { ...r, approvalStatus: "rejected" as ApprovalStatus } : r,
    ));

  const duplicateRecord = (id: string) => {
    const src = records.find(r => r.id === id);
    if (!src) return;
    const dupe: TimeOffRecord = {
      ...src,
      id: `to-${Date.now()}`,
      approvalStatus: "pending",
      createdAt: new Date().toISOString(),
    };
    setRecords(prev => [...prev, dupe]);
  };

  // ── Queries ───────────────────────────────────────────────────────────────

  const getRecordsForStaff = (staffId: number): TimeOffRecord[] =>
    records
      .filter(r => r.staffId === staffId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));

  const isOnApprovedLeave = (staffId: number, dateStr: string): TimeOffRecord | null =>
    records.find(r =>
      r.staffId === staffId &&
      r.approvalStatus === "approved" &&
      recordCoversDate(r, dateStr),
    ) ?? null;

  const getHolidayStats = (staffId: number) => {
    const year = new Date().getFullYear().toString();
    const used = records
      .filter(r =>
        r.staffId === staffId &&
        r.type === "holiday" &&
        r.approvalStatus === "approved" &&
        r.startDate.startsWith(year),
      )
      .reduce((sum, r) => sum + countDays(r.startDate, r.endDate), 0);
    return { used, remaining: Math.max(0, HOLIDAY_ALLOWANCE - used), allowance: HOLIDAY_ALLOWANCE };
  };

  return (
    <TimeOffContext.Provider value={{
      records,
      getRecordsForStaff,
      isOnApprovedLeave,
      saveRecord,
      deleteRecord,
      approveRecord,
      rejectRecord,
      duplicateRecord,
      getHolidayStats,
    }}>
      {children}
    </TimeOffContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTimeOff(): TimeOffContextValue {
  const ctx = useContext(TimeOffContext);
  if (!ctx) throw new Error("useTimeOff must be used within TimeOffProvider");
  return ctx;
}
