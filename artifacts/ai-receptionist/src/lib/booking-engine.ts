import type { TimelineEvent, TimelineEventType } from "@/data/messages";
import type { CustomerAppointment } from "@/data/customers";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BookingSlot {
  time24: string;
  display: string;
}

export interface AvailabilityResult {
  available: boolean;
  reason?: string;
  alternatives: BookingSlot[];
}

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
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const p = h >= 12 ? "pm" : "am";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return m === 0 ? `${h12}${p}` : `${h12}:${m.toString().padStart(2, "0")}${p}`;
}

// ─── Appointment conflict detection ──────────────────────────────────────────

type ApptSlot = Pick<CustomerAppointment, "date" | "startTime" | "endTime" | "staffId">;

function slotsOverlap(s1: number, e1: number, s2: number, e2: number): boolean {
  return s1 < e2 && e1 > s2;
}

export function isSlotAvailable(
  staffId: number,
  dateISO: string,
  startTime24: string,
  durationMinutes: number,
  existingAppointments: ApptSlot[],
  workStart = "09:00",
  workEnd = "18:00",
): boolean {
  const startMins = parseMinutes(startTime24);
  const endMins = startMins + durationMinutes;

  if (startMins < parseMinutes(workStart)) return false;
  if (endMins > parseMinutes(workEnd)) return false;

  const dayAppts = existingAppointments.filter(
    (a) => a.staffId === staffId && a.date === dateISO,
  );

  for (const a of dayAppts) {
    if (slotsOverlap(startMins, endMins, parseMinutes(a.startTime), parseMinutes(a.endTime))) {
      return false;
    }
  }
  return true;
}

// ─── Check availability + find alternatives ───────────────────────────────────

export function checkAvailability(
  staffId: number,
  dateISO: string,
  startTime24: string,
  durationMinutes: number,
  existingAppointments: ApptSlot[],
  workStart = "09:00",
  workEnd = "18:00",
  maxAlternatives = 3,
): AvailabilityResult {
  const available = isSlotAvailable(
    staffId, dateISO, startTime24, durationMinutes,
    existingAppointments, workStart, workEnd,
  );

  const alternatives = findAlternativeSlots(
    staffId, dateISO, durationMinutes, existingAppointments,
    workStart, workEnd, maxAlternatives, startTime24,
  );

  if (!available) {
    const startMins = parseMinutes(startTime24);
    const endMins = startMins + durationMinutes;
    const workStartMins = parseMinutes(workStart);
    const workEndMins = parseMinutes(workEnd);

    let reason = "Slot unavailable";
    if (startMins < workStartMins) reason = "Before opening hours";
    else if (endMins > workEndMins) reason = "After closing hours";
    else reason = "Conflict with existing appointment";

    return { available: false, reason, alternatives };
  }

  return { available: true, alternatives };
}

export function findAlternativeSlots(
  staffId: number,
  dateISO: string,
  durationMinutes: number,
  existingAppointments: ApptSlot[],
  workStart = "09:00",
  workEnd = "18:00",
  count = 3,
  excludeTime24?: string,
): BookingSlot[] {
  const results: BookingSlot[] = [];
  let cursor = parseMinutes(workStart);
  const workEndMins = parseMinutes(workEnd);

  while (cursor + durationMinutes <= workEndMins && results.length < count) {
    const time24 = minutesToHhmm(cursor);
    if (
      time24 !== excludeTime24 &&
      isSlotAvailable(staffId, dateISO, time24, durationMinutes, existingAppointments, workStart, workEnd)
    ) {
      results.push({ time24, display: displayTime12(time24) });
    }
    cursor += 30;
  }

  return results;
}

// ─── Build the 5-step booking confirmation timeline events ────────────────────

function makeEvId(): string {
  return `be-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface BookingEventOpts {
  customerName: string;
  staffName: string;
  service: string;
  dateLabel: string;
  timeLabel: string;
  durationMinutes: number;
  pricePence: number;
  alternativesChecked: number;
}

export function buildBookingTimelineEvents(opts: BookingEventOpts): TimelineEvent[] {
  const {
    customerName, staffName, service,
    dateLabel, timeLabel, durationMinutes, pricePence, alternativesChecked,
  } = opts;

  const priceLabel = `£${(pricePence / 100).toFixed(0)}`;
  const durLabel = durationMinutes >= 60
    ? `${Math.floor(durationMinutes / 60)}h${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60}m` : ""}`
    : `${durationMinutes} min`;
  const now = new Date();

  const ts = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString();

  return [
    {
      id: makeEvId(),
      type: "booking_requested" as TimelineEventType,
      timestamp: ts(0),
      title: "Booking Requested",
      actor: customerName,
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
      id: makeEvId(),
      type: "availability_checked" as TimelineEventType,
      timestamp: ts(500),
      title: "Availability Checked",
      actor: "AI",
      body: `Rota confirmed. ${staffName} is available on ${dateLabel} at ${timeLabel}. ${alternativesChecked} alternative slot${alternativesChecked !== 1 ? "s" : ""} identified.`,
      details: [
        { label: "Result", value: "Available ✓" },
        { label: "Rota status", value: "Confirmed" },
        { label: "Alternatives found", value: `${alternativesChecked} slot${alternativesChecked !== 1 ? "s" : ""}` },
        { label: "Conflict check", value: "No conflicts" },
      ],
    },
    {
      id: makeEvId(),
      type: "appointment_booked" as TimelineEventType,
      timestamp: ts(1000),
      title: "Appointment Confirmed",
      actor: "System",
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
      id: makeEvId(),
      type: "calendar_updated" as TimelineEventType,
      timestamp: ts(1500),
      title: "Calendar Updated",
      actor: "System",
      body: `Appointment added to ${staffName}'s calendar. Confirmation message queued for ${customerName}.`,
      details: [
        { label: "Added to", value: `${staffName}'s schedule` },
        { label: "Customer notification", value: "Confirmation message queued" },
        { label: "Reminder", value: "Scheduled 24h before appointment" },
      ],
    },
    {
      id: makeEvId(),
      type: "ai_memory_updated" as TimelineEventType,
      timestamp: ts(2000),
      title: "AI Memory Updated",
      actor: "AI",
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
  customerId: number;
  staffId: number;
  staffName: string;
  dateISO: string;
  startTime24: string;
  durationMinutes: number;
  service: string;
  pricePence: number;
}): CustomerAppointment {
  const { customerId, staffId, staffName, dateISO, startTime24, durationMinutes, service, pricePence } = opts;
  const endTime24 = minutesToHhmm(parseMinutes(startTime24) + durationMinutes);
  return {
    id: `ca-live-${Date.now()}`,
    customerId,
    staffId,
    staffName,
    date: dateISO,
    startTime: startTime24,
    endTime: endTime24,
    service,
    pricePence,
    status: "confirmed",
    statusHistory: [
      {
        status: "confirmed",
        timestamp: new Date().toISOString(),
        triggeredBy: "system",
        note: "Booked via AI Receptionist.",
      },
    ],
  };
}
