/**
 * Availability Engine
 *
 * Pure-function module — no React dependencies. Determines whether a given
 * time slot can be booked for a specific staff member, enforcing rules in
 * strict priority order:
 *
 *   Priority 1 — Time Off        (approved records covering the date)
 *   Priority 2 — Weekly Rota     (confirmed rota / staff scheduled / hours)
 *   Priority 3 — Existing Appointments
 *   Priority 4 — Manual Calendar Blocks
 *   Priority 5 — Business Opening Hours
 *
 * If no confirmed rota exists for the requested week, the slot requires manual
 * confirmation and the engine returns `requiresConfirmation: true` with the
 * canonical salon-facing message.
 */

import type { WorkingDay } from "@/data/staff";
import type { RotaWeek } from "@/data/rota";
import type { TimeOffRecord } from "@/data/time-off";
import { recordCoversDate, isActiveRecord, TIME_OFF_COLORS } from "@/data/time-off";
import { getWeekKey, DAY_TYPE_CONFIG } from "@/data/rota";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const DOW_TO_DAY: WorkingDay[] = [
  "sunday", "monday", "tuesday", "wednesday",
  "thursday", "friday", "saturday",
];

function mins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return mins(aStart) < mins(bEnd) && mins(aEnd) > mins(bStart);
}

function dateToStr(d: Date): string {
  const y  = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const dy = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${dy}`;
}

function timeToStr(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function parseBizHours(str?: string | null): { open: string; close: string } | null {
  if (!str) return null;
  const parts = str.split("-");
  return parts.length === 2 ? { open: parts[0], close: parts[1] } : null;
}

// ─── Public types ─────────────────────────────────────────────────────────────

/** Priority 1–5 mirrors the engine's rule order. */
export type BlockingPriority = 1 | 2 | 3 | 4 | 5;

export type AvailabilityStatus =
  | "available"
  | "requires_confirmation"   // No confirmed rota → needs manual salon confirmation
  | "blocked_time_off"        // Priority 1
  | "blocked_rota"            // Priority 2
  | "blocked_appointment"     // Priority 3
  | "blocked_manual"          // Priority 4
  | "blocked_business_hours"  // Priority 5
  | "incomplete";             // Insufficient params to evaluate

export interface AvailabilityResult {
  status: AvailabilityStatus;
  /** Slot is fully bookable without any caveats. */
  available: boolean;
  /**
   * True when no confirmed rota exists for the week.
   * Booking must be sent to the salon for manual confirmation.
   */
  requiresConfirmation: boolean;
  /** The exact user-facing message for the no-confirmed-rota case. */
  confirmationMessage: string;
  /** Which rule priority blocked this slot. */
  priority?: BlockingPriority;
  /** Short one-line label for the blocking reason. */
  blockingLabel?: string;
  /** Longer human-readable explanation. */
  blockingDetail?: string;
}

/** The time slot being evaluated. */
export interface AvailabilitySlot {
  staffId: number;
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // "HH:MM"
}

/** Minimal appointment shape the engine needs from the calendar. */
export interface EngineAppointment {
  staffId?: number;
  start: Date;
  end: Date;
  /** "booked" | "lunch" | "blocked" */
  type: string;
  /** "upcoming" | "completed" | "cancelled" */
  status: string;
  title?: string;
}

/** All data sources the engine consults. */
export interface EngineContext {
  timeOffRecords: TimeOffRecord[];
  rotas: RotaWeek[];
  appointments: EngineAppointment[];
  /** Opening hours from the business profile, e.g. `{ monday: "09:00-18:00" }`. */
  businessHours?: Record<string, string | null | undefined>;
}

// ─── Canonical messages ───────────────────────────────────────────────────────

export const NO_ROTA_CONFIRMATION_MESSAGE =
  "There is no confirmed rota for that week. " +
  "I can send this request to the salon for confirmation.";

// ─── Engine ───────────────────────────────────────────────────────────────────

/**
 * Evaluate a single slot against all availability rules in priority order.
 *
 * Callers should always honour `requiresConfirmation` — when true the slot
 * **must not** be auto-confirmed; the canonical `confirmationMessage` should
 * be surfaced to the user or AI agent instead.
 */
export function checkAvailability(
  slot: AvailabilitySlot,
  ctx: EngineContext,
): AvailabilityResult {
  const { staffId, date, startTime, endTime } = slot;
  const { timeOffRecords, rotas, appointments, businessHours } = ctx;

  const dayKey = DOW_TO_DAY[new Date(date).getDay()];

  // ── Priority 1: Time Off ───────────────────────────────────────────────
  // Matches "confirmed" (admin-created) and "approved" (legacy/staff portal).
  // Cancelled records are ignored.
  const timeOff = timeOffRecords.find(r =>
    r.staffId === staffId &&
    isActiveRecord(r) &&
    recordCoversDate(r, date),
  );
  if (timeOff) {
    const typeLabel = TIME_OFF_COLORS[timeOff.type].label;
    return {
      status: "blocked_time_off",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 1,
      blockingLabel: typeLabel,
      blockingDetail: timeOff.reason
        ? `Approved ${typeLabel}: "${timeOff.reason}"`
        : `Approved ${typeLabel} covers this date.`,
    };
  }

  // ── Priority 2: Weekly Rota ────────────────────────────────────────────
  const weekKey = getWeekKey(new Date(date));
  // New model: "published"; legacy/old format: "confirmed" — accept both.
  const confirmedRota = rotas.find(r => r.weekKey === weekKey && (r.status === "published" || r.status === "confirmed"));

  if (!confirmedRota) {
    return {
      status: "requires_confirmation",
      available: false,
      requiresConfirmation: true,
      confirmationMessage: NO_ROTA_CONFIRMATION_MESSAGE,
      priority: 2,
      blockingLabel: "No confirmed rota",
      blockingDetail: NO_ROTA_CONFIRMATION_MESSAGE,
    };
  }

  // New model uses `published`; old format uses `rows`.
  const rotaRows: any[] = (confirmedRota as any).published ?? (confirmedRota as any).rows ?? [];
  const rotaRow = rotaRows.find((r: any) => r.staffId === staffId);
  if (!rotaRow) {
    return {
      status: "blocked_rota",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 2,
      blockingLabel: "Not on rota",
      blockingDetail: "This staff member has no rota entry for this week.",
    };
  }

  const rotaDay = rotaRow.days[dayKey];
  if (!rotaDay || rotaDay.dayType !== "working") {
    const label = (rotaDay && DAY_TYPE_CONFIG[rotaDay.dayType]?.label) ?? "Not working";
    return {
      status: "blocked_rota",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 2,
      blockingLabel: label,
      blockingDetail: `Rota shows "${label.toLowerCase()}" on this day.`,
    };
  }

  // Outside rota working hours
  if (mins(startTime) < mins(rotaDay.start) || mins(endTime) > mins(rotaDay.end)) {
    return {
      status: "blocked_rota",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 2,
      blockingLabel: "Outside rota hours",
      blockingDetail: `Rota working hours: ${rotaDay.start}–${rotaDay.end}`,
    };
  }

  // Lunch break overlap
  if (overlaps(startTime, endTime, rotaDay.lunchStart, rotaDay.lunchEnd)) {
    return {
      status: "blocked_rota",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 2,
      blockingLabel: "Lunch break",
      blockingDetail: `Lunch: ${rotaDay.lunchStart}–${rotaDay.lunchEnd}`,
    };
  }

  // ── Priority 3: Existing Appointments ─────────────────────────────────
  const apptConflict = appointments.find(a =>
    a.staffId === staffId &&
    a.status !== "cancelled" &&
    a.type === "booked" &&
    dateToStr(a.start) === date &&
    overlaps(timeToStr(a.start), timeToStr(a.end), startTime, endTime),
  );
  if (apptConflict) {
    return {
      status: "blocked_appointment",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 3,
      blockingLabel: "Appointment conflict",
      blockingDetail: apptConflict.title
        ? `"${apptConflict.title}" is already booked at this time.`
        : "An existing appointment occupies this slot.",
    };
  }

  // ── Priority 4: Manual Calendar Blocks ────────────────────────────────
  const manualBlock = appointments.find(a =>
    a.staffId === staffId &&
    a.status !== "cancelled" &&
    a.type === "blocked" &&
    dateToStr(a.start) === date &&
    overlaps(timeToStr(a.start), timeToStr(a.end), startTime, endTime),
  );
  if (manualBlock) {
    return {
      status: "blocked_manual",
      available: false,
      requiresConfirmation: false,
      confirmationMessage: "",
      priority: 4,
      blockingLabel: "Time blocked",
      blockingDetail: manualBlock.title && manualBlock.title !== "Blocked"
        ? `Manually blocked: "${manualBlock.title}"`
        : "This slot has been manually blocked.",
    };
  }

  // ── Priority 5: Business Opening Hours ────────────────────────────────
  if (businessHours) {
    const biz = parseBizHours(businessHours[dayKey]);
    if (biz) {
      if (mins(startTime) < mins(biz.open) || mins(endTime) > mins(biz.close)) {
        return {
          status: "blocked_business_hours",
          available: false,
          requiresConfirmation: false,
          confirmationMessage: "",
          priority: 5,
          blockingLabel: "Outside business hours",
          blockingDetail: `Business hours: ${biz.open}–${biz.close}`,
        };
      }
    }
  }

  // ── All checks passed ─────────────────────────────────────────────────
  return {
    status: "available",
    available: true,
    requiresConfirmation: false,
    confirmationMessage: "",
  };
}

/**
 * Find every 30-minute-aligned start time on `date` for `staffId` where a
 * slot of `durationMins` passes all availability checks.
 *
 * Useful for surfacing available slot suggestions to a booking agent.
 */
export function findAvailableSlots(
  staffId: number,
  date: string,
  durationMins: number,
  ctx: EngineContext,
): string[] {
  const results: string[] = [];

  for (let m = 7 * 60; m + durationMins <= 21 * 60; m += 30) {
    const startTime = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const endMins   = m + durationMins;
    const endTime   = `${String(Math.floor(endMins / 60)).padStart(2, "0")}:${String(endMins % 60).padStart(2, "0")}`;
    const result = checkAvailability({ staffId, date, startTime, endTime }, ctx);
    if (result.available) results.push(startTime);
  }

  return results;
}

/**
 * Find which staff members are available for a given slot on a given date.
 * Useful for AI-driven staff assignment suggestions.
 */
export function findAvailableStaff(
  staffIds: number[],
  date: string,
  startTime: string,
  endTime: string,
  ctx: EngineContext,
): { staffId: number; result: AvailabilityResult }[] {
  return staffIds.map(staffId => ({
    staffId,
    result: checkAvailability({ staffId, date, startTime, endTime }, ctx),
  }));
}
