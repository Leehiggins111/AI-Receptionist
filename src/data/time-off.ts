// ─── Status types ─────────────────────────────────────────────────────────────

/**
 * Admin-created time off uses only "confirmed" and "cancelled".
 * The additional statuses ("pending", "approved", "rejected") are reserved for
 * the future staff portal, where staff members submit requests that an admin
 * must review. They are not exposed in the current admin UI.
 *
 * Future staff portal workflow:
 *   pending → approved | rejected
 *
 * Admin workflow (current):
 *   (new) → confirmed | cancelled
 */
export type ApprovalStatus =
  | "confirmed"  // Admin-created (immediate effect on rota & calendar)
  | "cancelled"  // Admin-cancelled (no longer blocks availability)
  // Staff portal statuses — not used in current admin UI:
  | "pending"    // Staff request awaiting admin review
  | "approved"   // Staff request approved by admin
  | "rejected";  // Staff request declined by admin

/** Statuses shown in the current admin UI. */
export const ADMIN_STATUSES: Extract<ApprovalStatus, "confirmed" | "cancelled">[] = [
  "confirmed",
  "cancelled",
];

export type TimeOffType =
  | "holiday" | "sick_leave" | "training"
  | "childcare" | "personal" | "other";

export interface TimeOffRecord {
  id: string;
  staffId: number;
  type: TimeOffType;
  startDate: string;          // "YYYY-MM-DD"
  endDate: string;            // "YYYY-MM-DD"
  startTime?: string;         // "HH:MM" — partial day only
  endTime?: string;           // "HH:MM"
  allDay: boolean;
  recurring: boolean;
  recurringPattern?: "weekly" | "monthly" | "yearly";
  reason?: string;
  notes?: string;
  approvalStatus: ApprovalStatus;
  createdAt: string;          // ISO 8601
}

// ─── Visual config ────────────────────────────────────────────────────────────

export const TIME_OFF_COLORS: Record<TimeOffType, {
  label: string; color: string; bg: string; text: string; border: string;
}> = {
  holiday:    { label: "Holiday",    color: "#3B82F6", bg: "#EFF6FF", text: "#1E40AF", border: "#BFDBFE" },
  sick_leave: { label: "Sick Leave", color: "#8B5CF6", bg: "#F5F3FF", text: "#5B21B6", border: "#DDD6FE" },
  training:   { label: "Training",   color: "#F97316", bg: "#FFF7ED", text: "#9A3412", border: "#FED7AA" },
  childcare:  { label: "Childcare",  color: "#EC4899", bg: "#FDF2F8", text: "#9D174D", border: "#FBCFE8" },
  personal:   { label: "Personal",   color: "#14B8A6", bg: "#F0FDFA", text: "#134E4A", border: "#99F6E4" },
  other:      { label: "Other",      color: "#9CA3AF", bg: "#F9FAFB", text: "#374151", border: "#D1D5DB" },
};

/**
 * Display config for every possible ApprovalStatus value.
 *
 * Only "confirmed" and "cancelled" are shown in the current admin UI.
 * The remaining entries support the future staff portal.
 */
export const APPROVAL_CONFIG: Record<ApprovalStatus, { label: string; cls: string }> = {
  // ── Admin statuses (current UI) ──────────────────────────────────────────
  confirmed: { label: "Confirmed", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-500 border border-slate-200 line-through" },
  // ── Staff portal statuses (future) ───────────────────────────────────────
  pending:   { label: "Pending",   cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  approved:  { label: "Approved",  cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  rejected:  { label: "Rejected",  cls: "bg-red-50 text-red-600 border border-red-200" },
};

export const HOLIDAY_ALLOWANCE = 28; // UK statutory default

export const ALL_TIME_OFF_TYPES: TimeOffType[] = [
  "holiday", "sick_leave", "training", "childcare", "personal", "other",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Inclusive calendar-day count between two YYYY-MM-DD strings. */
export function countDays(startDate: string, endDate: string): number {
  const s = new Date(startDate).getTime();
  const e = new Date(endDate).getTime();
  return Math.round((e - s) / 86_400_000) + 1;
}

/** True if dateStr (YYYY-MM-DD) falls within the record's date range. */
export function recordCoversDate(record: TimeOffRecord, dateStr: string): boolean {
  return record.startDate <= dateStr && record.endDate >= dateStr;
}

/**
 * Returns true when a record is "active" — i.e. it currently blocks
 * availability. Covers both the admin "confirmed" status and the legacy
 * staff-portal "approved" status so that older records remain compatible.
 */
export function isActiveRecord(record: TimeOffRecord): boolean {
  return record.approvalStatus === "confirmed" || record.approvalStatus === "approved";
}

/**
 * Map a TimeOffType to the corresponding rota DayType string.
 * Returns "day_off" for types that have no direct rota equivalent.
 */
export function timeOffTypeToRotaDayType(type: TimeOffType): string {
  if (type === "holiday")    return "holiday";
  if (type === "sick_leave") return "sick_leave";
  if (type === "training")   return "training";
  return "day_off";
}

// ─── Demo data ────────────────────────────────────────────────────────────────
// All demo records are admin-created, so they use "confirmed" status.

export const DEMO_TIME_OFF: TimeOffRecord[] = [
  {
    id: "to-1",
    staffId: 1,
    type: "holiday",
    startDate: "2026-06-15",
    endDate: "2026-06-19",
    allDay: true,
    recurring: false,
    reason: "Summer holiday",
    approvalStatus: "confirmed",
    createdAt: "2026-05-01T10:00:00Z",
  },
  {
    id: "to-2",
    staffId: 1,
    type: "sick_leave",
    startDate: "2026-05-08",
    endDate: "2026-05-08",
    allDay: true,
    recurring: false,
    approvalStatus: "confirmed",
    createdAt: "2026-05-08T09:00:00Z",
  },
  {
    id: "to-3",
    staffId: 1,
    type: "holiday",
    startDate: "2026-08-03",
    endDate: "2026-08-07",
    allDay: true,
    recurring: false,
    reason: "Late summer break",
    approvalStatus: "confirmed",
    createdAt: "2026-06-01T14:00:00Z",
  },
  {
    id: "to-4",
    staffId: 2,
    type: "holiday",
    startDate: "2026-07-06",
    endDate: "2026-07-10",
    allDay: true,
    recurring: false,
    reason: "Family holiday",
    approvalStatus: "confirmed",
    createdAt: "2026-05-15T14:00:00Z",
  },
  {
    id: "to-5",
    staffId: 2,
    type: "personal",
    startDate: "2026-05-20",
    endDate: "2026-05-20",
    allDay: true,
    recurring: false,
    approvalStatus: "confirmed",
    createdAt: "2026-05-19T16:00:00Z",
  },
  {
    id: "to-6",
    staffId: 3,
    type: "training",
    startDate: "2026-06-30",
    endDate: "2026-06-30",
    allDay: true,
    recurring: false,
    reason: "Advanced cutting techniques",
    approvalStatus: "confirmed",
    createdAt: "2026-06-01T10:00:00Z",
  },
  {
    id: "to-7",
    staffId: 3,
    type: "holiday",
    startDate: "2026-07-20",
    endDate: "2026-07-24",
    allDay: true,
    recurring: false,
    reason: "Annual leave",
    approvalStatus: "confirmed",
    createdAt: "2026-06-10T11:00:00Z",
  },
];
