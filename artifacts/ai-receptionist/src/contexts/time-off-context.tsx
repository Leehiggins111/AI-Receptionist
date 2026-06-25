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
  isActiveRecord,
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
  /**
   * Returns the active time-off record covering dateStr for staffId, or null.
   * "Active" means confirmed (admin-created) or approved (legacy/staff portal).
   */
  isOnApprovedLeave: (staffId: number, dateStr: string) => TimeOffRecord | null;
  /**
   * Upsert a record. Triggers rota update automatically when the record
   * becomes active (confirmed / approved). Pass prevApprovalStatus so the
   * context knows whether the status actually changed.
   *
   * Admin-created records should always arrive with approvalStatus "confirmed".
   */
  saveRecord: (record: TimeOffRecord, prevApprovalStatus?: ApprovalStatus) => void;
  deleteRecord: (id: string) => void;
  /**
   * Mark a confirmed record as cancelled.
   * NOTE: Does not automatically revert rota changes. Rota may need manual
   * adjustment after cancellation. TODO: add rota-revert logic in a future update.
   */
  cancelRecord: (id: string) => void;
  /**
   * Duplicate a record, producing a new confirmed admin record.
   */
  duplicateRecord: (id: string) => void;
  getHolidayStats: (staffId: number) => { used: number; remaining: number; allowance: number };
  // ── Future staff portal methods (not wired to current admin UI) ────────────
  /** Reserved for staff portal: approve a pending staff request. */
  approveRecord: (id: string) => void;
  /** Reserved for staff portal: reject a pending staff request. */
  rejectRecord: (id: string) => void;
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
   * Upsert a record. Triggers a rota update whenever the record transitions
   * to an active status (confirmed or approved) from a non-active one.
   *
   * Admin flow: always pass approvalStatus: "confirmed". The rota update
   * runs immediately on save, blocking availability without any extra steps.
   */
  const saveRecord = (record: TimeOffRecord, prevApprovalStatus?: ApprovalStatus) => {
    setRecords(prev => {
      const exists = prev.find(r => r.id === record.id);
      return exists
        ? prev.map(r => r.id === record.id ? record : r)
        : [...prev, record];
    });

    const wasActive = prevApprovalStatus
      ? prevApprovalStatus === "confirmed" || prevApprovalStatus === "approved"
      : false;

    if (isActiveRecord(record) && !wasActive) {
      updateRotaForApproval(record);
    }
  };

  const deleteRecord = (id: string) =>
    setRecords(prev => prev.filter(r => r.id !== id));

  /**
   * Cancel a confirmed record.
   * The record is kept for audit purposes but no longer blocks availability.
   * NOTE: Rota changes made when the record was confirmed are not automatically
   * reverted — adjust the rota manually if needed.
   */
  const cancelRecord = (id: string) =>
    setRecords(prev => prev.map(r =>
      r.id === id ? { ...r, approvalStatus: "cancelled" as ApprovalStatus } : r,
    ));

  const duplicateRecord = (id: string) => {
    const src = records.find(r => r.id === id);
    if (!src) return;
    const dupe: TimeOffRecord = {
      ...src,
      id: `to-${Date.now()}`,
      // Duplicated admin records are confirmed immediately
      approvalStatus: "confirmed",
      createdAt: new Date().toISOString(),
    };
    setRecords(prev => [...prev, dupe]);
    if (isActiveRecord(dupe)) {
      updateRotaForApproval(dupe);
    }
  };

  // ── Future staff portal methods ──────────────────────────────────────────
  // Not wired to the admin UI. Reserved for a future staff portal where
  // staff members submit requests that admin must review.

  const approveRecord = (id: string) => {
    const record = records.find(r => r.id === id);
    if (!record || isActiveRecord(record)) return;
    const approved: TimeOffRecord = { ...record, approvalStatus: "approved" };
    setRecords(prev => prev.map(r => r.id === id ? approved : r));
    updateRotaForApproval(approved);
  };

  const rejectRecord = (id: string) =>
    setRecords(prev => prev.map(r =>
      r.id === id ? { ...r, approvalStatus: "rejected" as ApprovalStatus } : r,
    ));

  // ── Queries ───────────────────────────────────────────────────────────────

  const getRecordsForStaff = (staffId: number): TimeOffRecord[] =>
    records
      .filter(r => r.staffId === staffId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));

  /**
   * Returns the active time-off record covering dateStr, or null.
   * Checks both "confirmed" (admin) and "approved" (legacy/staff portal).
   * Cancelled records are ignored.
   */
  const isOnApprovedLeave = (staffId: number, dateStr: string): TimeOffRecord | null =>
    records.find(r =>
      r.staffId === staffId &&
      isActiveRecord(r) &&
      recordCoversDate(r, dateStr),
    ) ?? null;

  const getHolidayStats = (staffId: number) => {
    const year = new Date().getFullYear().toString();
    const used = records
      .filter(r =>
        r.staffId === staffId &&
        r.type === "holiday" &&
        isActiveRecord(r) &&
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
      cancelRecord,
      duplicateRecord,
      getHolidayStats,
      approveRecord,
      rejectRecord,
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
