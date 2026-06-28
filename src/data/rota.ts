import { addWeeks, getISOWeek, getISOWeekYear, startOfISOWeek } from "date-fns";
import type { WorkingDay } from "./staff";

export const ROTA_DAYS: WorkingDay[] = [
  "monday","tuesday","wednesday","thursday","friday","saturday","sunday",
];

export type RotaStatus = "not_set" | "draft" | "confirmed" | "published";

export type DayType = "working" | "day_off" | "holiday" | "training" | "sick_leave" | "custom";

export interface RotaDayEntry {
  dayType: DayType;
  start: string;
  end: string;
  lunchStart: string;
  lunchEnd: string;
  note?: string;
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

// ─── Day type config ──────────────────────────────────────────────────────────

export const DAY_TYPE_CONFIG: Record<DayType, {
  label: string;
  color: string;
  bg: string;
  textColor: string;
}> = {
  working:    { label: "Working",    color: "#10B981", bg: "#ECFDF5", textColor: "#065F46" },
  day_off:    { label: "Day Off",    color: "#9CA3AF", bg: "#F9FAFB", textColor: "#6B7280" },
  holiday:    { label: "Holiday",    color: "#3B82F6", bg: "#EFF6FF", textColor: "#1E40AF" },
  training:   { label: "Training",   color: "#F97316", bg: "#FFF7ED", textColor: "#9A3412" },
  sick_leave: { label: "Sick Leave", color: "#8B5CF6", bg: "#F5F3FF", textColor: "#5B21B6" },
  custom:     { label: "Custom",     color: "#EAB308", bg: "#FEFCE8", textColor: "#713F12" },
};

// ─── Hours helpers ────────────────────────────────────────────────────────────

export function parseMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function calcDayHours(entry: RotaDayEntry): number {
  if (entry.dayType !== "working") return 0;
  const worked = parseMins(entry.end) - parseMins(entry.start);
  const lunch  = parseMins(entry.lunchEnd) - parseMins(entry.lunchStart);
  return Math.max(0, (worked - lunch) / 60);
}

export function calcWeekHours(row: RotaStaffRow): number {
  return ROTA_DAYS.reduce((sum, day) => sum + calcDayHours(row.days[day]), 0);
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
  return addWeeks(startOfISOWeek(jan4), week - 1);
}

export function shiftWeekKey(weekKey: string, delta: number): string {
  return getWeekKey(addWeeks(weekKeyToMonday(weekKey), delta));
}

export function defaultRotaDayEntry(working = false): RotaDayEntry {
  return {
    dayType: working ? "working" : "day_off",
    start: "09:00", end: "18:00", lunchStart: "13:00", lunchEnd: "14:00",
  };
}
