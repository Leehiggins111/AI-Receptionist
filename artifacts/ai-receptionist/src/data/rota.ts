import { addWeeks, getISOWeek, getISOWeekYear, startOfISOWeek } from "date-fns";
import type { WorkingDay } from "./staff";

export const ROTA_DAYS: WorkingDay[] = [
  "monday","tuesday","wednesday","thursday","friday","saturday","sunday",
];

export type RotaStatus = "not_set" | "draft" | "confirmed";

export interface RotaDayEntry {
  enabled: boolean;
  start: string;
  end: string;
  lunchStart: string;
  lunchEnd: string;
}

export interface RotaStaffRow {
  staffId: number;
  days: Record<WorkingDay, RotaDayEntry>;
}

export interface RotaWeek {
  weekKey: string;
  status: RotaStatus;
  rows: RotaStaffRow[];
}

// ─── Week key helpers ─────────────────────────────────────────────────────────

export function getWeekKey(date: Date): string {
  return `${getISOWeekYear(date)}-W${String(getISOWeek(date)).padStart(2, "0")}`;
}

export function weekKeyToMonday(weekKey: string): Date {
  const [yearStr, wStr] = weekKey.split("-W");
  const year = parseInt(yearStr, 10);
  const week = parseInt(wStr, 10);
  const jan4 = new Date(year, 0, 4);
  const w1Monday = startOfISOWeek(jan4);
  return addWeeks(w1Monday, week - 1);
}

export function shiftWeekKey(weekKey: string, delta: number): string {
  return getWeekKey(addWeeks(weekKeyToMonday(weekKey), delta));
}

export function defaultRotaDayEntry(enabled = false): RotaDayEntry {
  return { enabled, start: "09:00", end: "18:00", lunchStart: "13:00", lunchEnd: "14:00" };
}
