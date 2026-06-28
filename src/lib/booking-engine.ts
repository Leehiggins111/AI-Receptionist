import type { TimelineEvent, TimelineEventType } from "@/data/messages";
import type { CustomerAppointment } from "@/data/customers";
import type { StaffMember, WorkingDay } from "@/data/staff";
import type { RotaWeek } from "@/data/rota";
import type { TimeOffRecord } from "@/data/time-off";
import { getWeekKey } from "@/data/rota";
import { recordCoversDate, isActiveRecord } from "@/data/time-off";

// ─── Time utilities ───────────────────────────────────────────────────────────

export function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToHhmm(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export function displayTime12(hhmm: string): string {
  const mins = parseMinutes(hhmm);
  const h    = Math.floor(mins / 60);
  const m    = mins % 60;
  const p    = h >= 12 ? "pm" : "am";
  const h12  = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return m === 0 ? `${h12}${p}` : `${h12}:${m.toString().padStart(2, "0")}${p}`;
}

/** "2026-07-03" → "Friday 3rd July" */
export function dateISOToLabel(dateISO: string): string {
  const d      = new Date(dateISO + "T12:00:00Z");
  const days   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const n = d.getUTCDate();
  const suffix = n === 1 || n === 21 || n === 31 ? "st"
               : n === 2 || n === 22             ? "nd"
               : n === 3 || n === 23             ? "rd" : "th";
  return `${days[d.getUTCDay()]} ${n}${suffix} ${months[d.getUTCMonth()]}`;
}

// ─── Slot overlap detection ───────────────────────────────────────────────────

function slotsOverlap(s1: number, e1: number, s2: number, e2: number): boolean {
  return s1 < e2 && e1 > s2;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BookingSlot {
  time24: string;
  display: string;
}

/** Resolved working schedule for a staff member on a specific date. */
export interface StaffDaySchedule {
  isWorking:         boolean;
  notWorkingReason?: "day_off" | "holiday" | "sick_leave" | "training" | "custom";
  workStart:         string;  // "HH:MM"
  workEnd:           string;
  lunchStart:        string;
  lunchEnd:          string;
  blockedSlots:      { start: string; end: string; reason: string }[];
}

/** A real alternative slot — includes date info for cross-day suggestions. */
export interface AvailableAlternative extends BookingSlot {
  dateISO:   string;
  dateLabel: string;
  isSameDay: boolean;
}

/** Full result from the AI availability checker. */
export interface RealAvailabilityResult {
  available: boolean;
  reason?:   string;
  checkedFactors: {
    isWorkingDay:           boolean;
    isOnLeave:              boolean;
    inWorkingHours:         boolean;
    hasLunchConflict:       boolean;
    hasAppointmentConflict: boolean;
  };
  alternatives: AvailableAlternative[];
}

/** Legacy simple result kept for backward-compatibility. */
export interface AvailabilityResult {
  available:    boolean;
  reason?:      string;
  alternatives: BookingSlot[];
}

// ─── Day-of-week resolution ───────────────────────────────────────────────────

const DOW_KEYS: WorkingDay[] = [
  "sunday","monday","tuesday","wednesday","thursday","friday","saturday",
];

function dateToDow(dateISO: string): WorkingDay {
  return DOW_KEYS[new Date(dateISO + "T12:00:00Z").getUTCDay()];
}

// ─── Core: resolve a staff member's schedule for a given date ─────────────────

export function getStaffDaySchedule(
  staffId:        number,
  dateISO:        string,
  staffList:      StaffMember[],
  rotas:          RotaWeek[],
  timeOffRecords: TimeOffRecord[],
): StaffDaySchedule {
  const member = staffList.find((s) => s.id === staffId);
  const blank: StaffDaySchedule = {
    isWorking: false, notWorkingReason: "day_off",
    workStart: "09:00", workEnd: "18:00",
    lunchStart: "13:00", lunchEnd: "14:00",
    blockedSlots: [],
  };

  if (!member) return blank;

  // 1. Active time-off takes highest priority ────────────────────────────────
  const activeTimeOff = timeOffRecords.find(
    (r) => r.staffId === staffId && isActiveRecord(r) && recordCoversDate(r, dateISO),
  );

  if (activeTimeOff?.allDay) {
    const reason: StaffDaySchedule["notWorkingReason"] =
      activeTimeOff.type === "holiday"    ? "holiday"    :
      activeTimeOff.type === "sick_leave" ? "sick_leave" :
      activeTimeOff.type === "training"   ? "training"   : "custom";
    return { ...blank, notWorkingReason: reason };
  }

  // 2. Base availability from StaffMember.availability ──────────────────────
  const dow    = dateToDow(dateISO);
  const avail  = member.availability[dow];
  let isWorking  = avail?.enabled ?? false;
  let workStart  = avail?.start      ?? "09:00";
  let workEnd    = avail?.end        ?? "18:00";
  let lunchStart = avail?.lunchStart ?? "13:00";
  let lunchEnd   = avail?.lunchEnd   ?? "14:00";

  // 3. Override with published rota if available ────────────────────────────
  const weekKey = getWeekKey(new Date(dateISO + "T12:00:00Z"));
  const rota    = rotas.find((r) => r.weekKey === weekKey);
  if (rota) {
    // AI Receptionist always uses the published rota, never the draft.
    const publishedRows = (rota as any).published ?? (rota as any).rows ?? [];
    const rotaRow = publishedRows.find((r: any) => r.staffId === staffId);
    if (rotaRow) {
      const entry = rotaRow.days[dow];
      if (entry) {
        if (entry.dayType !== "working") {
          const reason: StaffDaySchedule["notWorkingReason"] =
            entry.dayType === "holiday"    ? "holiday"    :
            entry.dayType === "sick_leave" ? "sick_leave" :
            entry.dayType === "training"   ? "training"   :
            entry.dayType === "day_off"    ? "day_off"    : "custom";
          return { ...blank, notWorkingReason: reason };
        }
        isWorking  = true;
        workStart  = entry.start;
        workEnd    = entry.end;
        lunchStart = entry.lunchStart;
        lunchEnd   = entry.lunchEnd;
      }
    }
  }

  if (!isWorking) return { ...blank, notWorkingReason: "day_off" };

  // 4. Partial-day time-off → blocked slot ──────────────────────────────────
  const blockedSlots: StaffDaySchedule["blockedSlots"] = [];
  if (activeTimeOff && !activeTimeOff.allDay && activeTimeOff.startTime && activeTimeOff.endTime) {
    blockedSlots.push({
      start:  activeTimeOff.startTime,
      end:    activeTimeOff.endTime,
      reason: activeTimeOff.type,
    });
  }

  return { isWorking: true, workStart, workEnd, lunchStart, lunchEnd, blockedSlots };
}

// ─── Get all free 30-min-aligned slots in a single day ───────────────────────

type ApptLike = Pick<CustomerAppointment, "date" | "startTime" | "endTime" | "staffId">;

function getAllFreeSlotsForDay(
  staffId:              number,
  dateISO:              string,
  durationMinutes:      number,
  schedule:             StaffDaySchedule,
  existingAppointments: ApptLike[],
): { time24: string }[] {
  const results: { time24: string }[] = [];
  let cursor = parseMinutes(schedule.workStart);
  const workEndMins   = parseMinutes(schedule.workEnd);
  const lunchStartMins = parseMinutes(schedule.lunchStart);
  const lunchEndMins   = parseMinutes(schedule.lunchEnd);

  const dayAppts = existingAppointments.filter(
    (a) => a.staffId === staffId && a.date === dateISO,
  );

  while (cursor + durationMinutes <= workEndMins) {
    const endMins = cursor + durationMinutes;

    const hasLunch   = slotsOverlap(cursor, endMins, lunchStartMins, lunchEndMins);
    const hasBlocked = schedule.blockedSlots.some((bs) =>
      slotsOverlap(cursor, endMins, parseMinutes(bs.start), parseMinutes(bs.end)),
    );
    const hasAppt = dayAppts.some((a) =>
      slotsOverlap(cursor, endMins, parseMinutes(a.startTime), parseMinutes(a.endTime)),
    );

    if (!hasLunch && !hasBlocked && !hasAppt) {
      results.push({ time24: minutesToHhmm(cursor) });
    }
    cursor += 30;
  }

  return results;
}

// ─── Find real alternatives: same day nearest first, then next working days ───

export interface FindAlternativesOpts {
  staffId:              number;
  dateISO:              string;
  startTime24:          string;
  durationMinutes:      number;
  staffList:            StaffMember[];
  rotas:                RotaWeek[];
  timeOffRecords:       TimeOffRecord[];
  existingAppointments: ApptLike[];
  maxAlternatives?:     number;
}

export function findRealAlternatives(opts: FindAlternativesOpts): AvailableAlternative[] {
  const {
    staffId, dateISO, startTime24, durationMinutes,
    staffList, rotas, timeOffRecords, existingAppointments,
    maxAlternatives = 3,
  } = opts;

  const requestedMins = parseMinutes(startTime24);
  const results: AvailableAlternative[] = [];
  const baseDate = new Date(dateISO + "T12:00:00Z");

  for (let dayOffset = 0; dayOffset <= 14 && results.length < maxAlternatives; dayOffset++) {
    const searchDate = new Date(baseDate);
    searchDate.setUTCDate(baseDate.getUTCDate() + dayOffset);
    const searchDateISO = searchDate.toISOString().slice(0, 10);
    const isSameDay = dayOffset === 0;

    const schedule = getStaffDaySchedule(staffId, searchDateISO, staffList, rotas, timeOffRecords);
    if (!schedule.isWorking) continue;

    const slots = getAllFreeSlotsForDay(staffId, searchDateISO, durationMinutes, schedule, existingAppointments);

    // Same day: sort by proximity to requested time; other days: already chronological
    const sorted = isSameDay
      ? [...slots].sort(
          (a, b) =>
            Math.abs(parseMinutes(a.time24) - requestedMins) -
            Math.abs(parseMinutes(b.time24) - requestedMins),
        )
      : slots;

    // On same day, skip the original requested slot (it's what we're replacing)
    const filtered = isSameDay ? sorted.filter((s) => s.time24 !== startTime24) : sorted;

    for (const slot of filtered) {
      if (results.length >= maxAlternatives) break;
      results.push({
        time24:    slot.time24,
        display:   displayTime12(slot.time24),
        dateISO:   searchDateISO,
        dateLabel: dateISOToLabel(searchDateISO),
        isSameDay,
      });
    }
  }

  return results;
}

// ─── Core: full availability check ───────────────────────────────────────────

export interface CheckRealAvailabilityOpts extends FindAlternativesOpts {}

export function checkRealAvailability(opts: CheckRealAvailabilityOpts): RealAvailabilityResult {
  const { staffId, dateISO, startTime24, durationMinutes, existingAppointments } = opts;

  const schedule    = getStaffDaySchedule(staffId, dateISO, opts.staffList, opts.rotas, opts.timeOffRecords);
  const startMins   = parseMinutes(startTime24);
  const endMins     = startMins + durationMinutes;

  const factors: RealAvailabilityResult["checkedFactors"] = {
    isWorkingDay:           schedule.isWorking,
    isOnLeave:              !schedule.isWorking && !!schedule.notWorkingReason && schedule.notWorkingReason !== "day_off",
    inWorkingHours:         false,
    hasLunchConflict:       false,
    hasAppointmentConflict: false,
  };

  // ── Not a working day ─────────────────────────────────────────────────────
  if (!schedule.isWorking) {
    const label = schedule.notWorkingReason?.replace("_", " ") ?? "day off";
    const reason = factors.isOnLeave ? `On ${label}` : "Not a working day";
    return { available: false, reason, checkedFactors: factors, alternatives: findRealAlternatives(opts) };
  }

  const workStartMins  = parseMinutes(schedule.workStart);
  const workEndMins    = parseMinutes(schedule.workEnd);
  factors.inWorkingHours = startMins >= workStartMins && endMins <= workEndMins;

  // ── Outside working hours ─────────────────────────────────────────────────
  if (!factors.inWorkingHours) {
    const reason = startMins < workStartMins
      ? `Before working hours (${displayTime12(schedule.workStart)})`
      : `After working hours (ends ${displayTime12(schedule.workEnd)})`;
    return { available: false, reason, checkedFactors: factors, alternatives: findRealAlternatives(opts) };
  }

  // ── Lunch break ───────────────────────────────────────────────────────────
  const lunchStartMins = parseMinutes(schedule.lunchStart);
  const lunchEndMins   = parseMinutes(schedule.lunchEnd);
  factors.hasLunchConflict = slotsOverlap(startMins, endMins, lunchStartMins, lunchEndMins);
  if (factors.hasLunchConflict) {
    const reason = `Conflicts with lunch break (${displayTime12(schedule.lunchStart)}–${displayTime12(schedule.lunchEnd)})`;
    return { available: false, reason, checkedFactors: factors, alternatives: findRealAlternatives(opts) };
  }

  // ── Custom blocked slots ──────────────────────────────────────────────────
  for (const bs of schedule.blockedSlots) {
    if (slotsOverlap(startMins, endMins, parseMinutes(bs.start), parseMinutes(bs.end))) {
      const reason = `Blocked: ${bs.reason.replace("_", " ")}`;
      return { available: false, reason, checkedFactors: factors, alternatives: findRealAlternatives(opts) };
    }
  }

  // ── Existing appointment conflict ─────────────────────────────────────────
  const dayAppts = existingAppointments.filter((a) => a.staffId === staffId && a.date === dateISO);
  for (const a of dayAppts) {
    if (slotsOverlap(startMins, endMins, parseMinutes(a.startTime), parseMinutes(a.endTime))) {
      factors.hasAppointmentConflict = true;
      const reason = "Conflicts with an existing appointment";
      return { available: false, reason, checkedFactors: factors, alternatives: findRealAlternatives(opts) };
    }
  }

  // ── All clear ─────────────────────────────────────────────────────────────
  return { available: true, checkedFactors: factors, alternatives: [] };
}

// ─── Legacy helpers kept for backward-compatibility ───────────────────────────

export function isSlotAvailable(
  staffId:              number,
  dateISO:              string,
  startTime24:          string,
  durationMinutes:      number,
  existingAppointments: ApptLike[],
  workStart = "09:00",
  workEnd   = "18:00",
): boolean {
  const startMins = parseMinutes(startTime24);
  const endMins   = startMins + durationMinutes;
  if (startMins < parseMinutes(workStart)) return false;
  if (endMins   > parseMinutes(workEnd))   return false;
  const dayAppts = existingAppointments.filter((a) => a.staffId === staffId && a.date === dateISO);
  return !dayAppts.some((a) => slotsOverlap(startMins, endMins, parseMinutes(a.startTime), parseMinutes(a.endTime)));
}

export function checkAvailability(
  staffId:              number,
  dateISO:              string,
  startTime24:          string,
  durationMinutes:      number,
  existingAppointments: ApptLike[],
  workStart          = "09:00",
  workEnd            = "18:00",
  maxAlternatives    = 3,
): AvailabilityResult {
  const available = isSlotAvailable(staffId, dateISO, startTime24, durationMinutes, existingAppointments, workStart, workEnd);
  const alternatives = findAlternativeSlots(staffId, dateISO, durationMinutes, existingAppointments, workStart, workEnd, maxAlternatives, startTime24);

  if (!available) {
    const s = parseMinutes(startTime24), e = s + durationMinutes;
    const ws = parseMinutes(workStart),  we = parseMinutes(workEnd);
    let reason = s < ws ? "Before opening hours" : e > we ? "After closing hours" : "Conflict with existing appointment";
    return { available: false, reason, alternatives };
  }
  return { available: true, alternatives };
}

export function findAlternativeSlots(
  staffId:              number,
  dateISO:              string,
  durationMinutes:      number,
  existingAppointments: ApptLike[],
  workStart          = "09:00",
  workEnd            = "18:00",
  count              = 3,
  excludeTime24?:       string,
): BookingSlot[] {
  const results: BookingSlot[] = [];
  let cursor = parseMinutes(workStart);
  const workEndMins = parseMinutes(workEnd);
  while (cursor + durationMinutes <= workEndMins && results.length < count) {
    const time24 = minutesToHhmm(cursor);
    if (time24 !== excludeTime24 && isSlotAvailable(staffId, dateISO, time24, durationMinutes, existingAppointments, workStart, workEnd)) {
      results.push({ time24, display: displayTime12(time24) });
    }
    cursor += 30;
  }
  return results;
}

// ─── Build 5-step booking confirmation timeline events ────────────────────────

function makeEvId(): string {
  return `be-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface BookingEventOpts {
  customerName:        string;
  staffName:           string;
  service:             string;
  dateLabel:           string;
  timeLabel:           string;
  durationMinutes:     number;
  pricePence:          number;
  alternativesChecked: number;
}

export function buildBookingTimelineEvents(opts: BookingEventOpts): TimelineEvent[] {
  const { customerName, staffName, service, dateLabel, timeLabel, durationMinutes, pricePence, alternativesChecked } = opts;
  const priceLabel = `£${(pricePence / 100).toFixed(0)}`;
  const durLabel   = durationMinutes >= 60
    ? `${Math.floor(durationMinutes / 60)}h${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60}m` : ""}`
    : `${durationMinutes} min`;
  const now = new Date();
  const ts  = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString();

  return [
    {
      id: makeEvId(), type: "booking_requested" as TimelineEventType,
      timestamp: ts(0), title: "Booking Requested", actor: customerName,
      body: `${service} requested with ${staffName} on ${dateLabel} at ${timeLabel}.`,
      details: [
        { label: "Service", value: service },
        { label: "Stylist", value: staffName },
        { label: "Requested date", value: `${dateLabel} · ${timeLabel}` },
        { label: "Duration", value: durLabel },
        { label: "Price", value: priceLabel },
      ],
    },
    {
      id: makeEvId(), type: "availability_checked" as TimelineEventType,
      timestamp: ts(500), title: "Availability Checked", actor: "AI",
      body: `Rota confirmed. ${staffName} is available on ${dateLabel} at ${timeLabel}. ${alternativesChecked} alternative slot${alternativesChecked !== 1 ? "s" : ""} identified.`,
      details: [
        { label: "Result", value: "Available ✓" },
        { label: "Rota status", value: "Confirmed" },
        { label: "Alternatives found", value: `${alternativesChecked} slot${alternativesChecked !== 1 ? "s" : ""}` },
        { label: "Conflict check", value: "No conflicts" },
      ],
    },
    {
      id: makeEvId(), type: "appointment_booked" as TimelineEventType,
      timestamp: ts(1000), title: "Appointment Confirmed", actor: "System",
      body: `${staffName} · ${service} · ${dateLabel} · ${timeLabel}`,
      details: [
        { label: "Stylist", value: staffName },
        { label: "Service", value: service },
        { label: "Date & time", value: `${dateLabel} · ${timeLabel}` },
        { label: "Duration", value: durLabel },
        { label: "Price", value: priceLabel },
        { label: "Status", value: "Confirmed" },
      ],
    },
    {
      id: makeEvId(), type: "calendar_updated" as TimelineEventType,
      timestamp: ts(1500), title: "Calendar Updated", actor: "System",
      body: `Appointment added to ${staffName}'s calendar. Confirmation message queued for ${customerName}.`,
      details: [
        { label: "Added to", value: `${staffName}'s schedule` },
        { label: "Customer notification", value: "Confirmation message queued" },
        { label: "Reminder", value: "Scheduled 24h before appointment" },
      ],
    },
    {
      id: makeEvId(), type: "ai_memory_updated" as TimelineEventType,
      timestamp: ts(2000), title: "AI Memory Updated", actor: "AI",
      body: `Preferred stylist, service, and appointment time saved for ${customerName}.`,
      details: [
        { label: "Preferred stylist", value: staffName },
        { label: "Preferred service", value: service },
        { label: "Preferred time", value: timeLabel },
        { label: "Memory confidence", value: "High — 3+ consistent bookings" },
      ],
    },
  ];
}

// ─── Build a confirmed CustomerAppointment ────────────────────────────────────

export function buildConfirmedAppointment(opts: {
  customerId:      number;
  staffId:         number;
  staffName:       string;
  dateISO:         string;
  startTime24:     string;
  durationMinutes: number;
  service:         string;
  pricePence:      number;
}): CustomerAppointment {
  const { customerId, staffId, staffName, dateISO, startTime24, durationMinutes, service, pricePence } = opts;
  const endTime24 = minutesToHhmm(parseMinutes(startTime24) + durationMinutes);
  return {
    id: `ca-live-${Date.now()}`,
    customerId, staffId, staffName,
    date: dateISO, startTime: startTime24, endTime: endTime24,
    service, pricePence, status: "confirmed",
    statusHistory: [{
      status: "confirmed", timestamp: new Date().toISOString(),
      triggeredBy: "system", note: "Booked via AI Receptionist.",
    }],
  };
}
