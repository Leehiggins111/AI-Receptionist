/**
 * AI Receptionist Brain
 *
 * Central intelligence layer. Pure computation — no React, no side effects.
 * Aggregates every data source into one rich context object and exposes
 * structured query functions that future AI conversations will call.
 *
 * Architecture:
 *   buildAiBrainContext()  →  AiBrainContext          (build once)
 *   query*(brain, ...)     →  structured answer        (call many times)
 *
 * Medical / allergy data is included READ-ONLY.
 * The brain NEVER writes to clinical fields.
 */

import { differenceInWeeks, parseISO, addDays, format } from "date-fns";
import type { StaffMember } from "@/data/staff";
import type { RotaWeek }    from "@/data/rota";
import type { TimeOffRecord } from "@/data/time-off";
import { isActiveRecord, recordCoversDate } from "@/data/time-off";
import type { Customer, CustomerAppointment, CustomerMessage } from "@/data/customers";
import {
  isUpcomingStatus, isPastAppointment, isCompletedStatus,
  isCancelledStatus, isNoShowStatus,
  BOOKING_PREFERENCES,
} from "@/data/customers";
import type { ServiceDefinition } from "@/data/services";
import {
  computeCustomerInsights, computeHealthScore, generateCustomerTags,
  generateAiMemory, HEALTH_TIER_CONFIG,
} from "@/lib/customer-learning-engine";
import { findAvailableSlots } from "@/lib/availability-engine";

// ─── Exported types ───────────────────────────────────────────────────────────

export interface BrainMeta {
  compiledAt: string;           // ISO timestamp
  dataAsOf: string;             // "YYYY-MM-DD" date context was built for
  customerCount: number;
  staffCount: number;
  serviceCount: number;
  upcomingAppointmentCount: number;
  totalAppointmentsIndexed: number;
}

export interface ServiceKnowledge {
  name: string;
  pricePence: number;
  durationMinutes: number;
  requiresPatchTest: boolean;
  requiresDeposit: boolean;
  requiresConsultation: boolean;
  aiCanAutoBook: boolean;
  staffWhoPerform: string[];    // staff names who list this service
}

export interface StaffTimeOff {
  id: string;
  startDate: string;
  endDate: string;
  type: string;
  reason?: string;
}

export interface AppointmentRef {
  id: string;
  customerId: number;
  customerName: string;
  date: string;
  startTime: string;
  endTime: string;
  service: string;
  status: string;
}

export interface StaffKnowledge {
  id: number;
  name: string;
  role: string;
  colorHex: string;
  phone: string;
  email: string;
  services: string[];
  workingDays: string[];
  activeTimeOff: StaffTimeOff[];
  upcomingAppointments: AppointmentRef[];
  /** Customers who have selected this stylist as preferred. */
  regularCustomers: { customerId: number; name: string; visitCount: number }[];
  /** Whether this staff member is available today (simplified check). */
  availableToday: boolean;
}

export interface CustomerKnowledge {
  // ── Identity ────────────────────────────────────────────────────────────────
  id: number;
  name: string;
  phone: string;
  email: string;
  status: string;

  // ── AI-derived scheduling facts ──────────────────────────────────────────
  preferredStylist: string | null;
  preferredStylistId: number | null;
  preferredService: string | null;
  preferredDay: string | null;
  preferredTime: string | null;        // "Morning" | "Afternoon"
  preferredContact: string | null;

  // ── Visit history ─────────────────────────────────────────────────────────
  totalVisits: number;
  weeksSinceLastVisit: number | null;  // null = never visited
  lastVisitDate: string | null;
  lastVisitService: string | null;
  nextAppointmentDate: string | null;
  nextAppointmentService: string | null;
  nextAppointmentStaff: string | null;
  averageSpendPence: number;
  lifetimeSpendPence: number;

  // ── Risk signals ──────────────────────────────────────────────────────────
  cancellationRatePct: number;         // 0–100
  noShowRatePct: number;               // 0–100
  depositRequired: boolean;

  // ── Health & AI intelligence ──────────────────────────────────────────────
  healthScore: number;                 // 0–100
  healthTier: string;                  // "Excellent" | "Good" | "Average" | "At Risk"
  tags: string[];
  aiMemory: { fact: string; confidence: number; category: string; emoji: string }[];

  // ── Protected clinical data (read-only — brain NEVER auto-modifies) ───────
  allergies: string | null;
  patchTestStatus: string;
  hairNotes: string | null;
  internalNotes: string | null;

  // ── Appointments (pre-filtered references) ────────────────────────────────
  upcomingAppointments: AppointmentRef[];
  recentAppointments: AppointmentRef[];   // last 6 completed/past
}

export interface BrainIntelligence {
  /** Customers with no visit in ≥8 weeks and no upcoming appointment. */
  lapsedCustomers: { customerId: number; name: string; weeksSince: number; phone: string }[];
  /** Customers who need a patch test before their next colour service. */
  customersNeedingPatchTest: { customerId: number; name: string; reason: string; phone: string }[];
  /** Customers flagged as cancellation risks (≥20% rate, ≥3 past appts). */
  cancellationRisks: { customerId: number; name: string; cancelRate: number }[];
  /** Customers flagged as no-show risks. */
  noShowRisks: { customerId: number; name: string; noShowRate: number }[];
  /** Who can perform which services. */
  staffCapabilityMatrix: { service: string; staff: string[] }[];
  /** Upcoming appointments in the next 14 days, sorted by date. */
  upcomingAppointments: AppointmentRef[];
  /** Cancellations and no-shows from the last 30 days. */
  recentCancellationsAndNoShows: AppointmentRef[];
}

export interface BusinessRule {
  id: string;
  category: "booking" | "health-and-safety" | "financial" | "operational" | "ai-behaviour";
  rule: string;
  rationale: string;
  enforcedBy: "system" | "staff" | "ai";
}

export interface AiBrainContext {
  meta: BrainMeta;
  staff: StaffKnowledge[];
  services: ServiceKnowledge[];
  customers: CustomerKnowledge[];
  intelligence: BrainIntelligence;
  rules: BusinessRule[];
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function toRef(
  a: CustomerAppointment,
  customerName: string,
): AppointmentRef {
  return {
    id: a.id,
    customerId: a.customerId,
    customerName,
    date: a.date,
    startTime: a.startTime,
    endTime: a.endTime,
    service: a.service,
    status: a.status,
  };
}

function todayStr(today: Date): string {
  return format(today, "yyyy-MM-dd");
}

// ─── Brain builder ────────────────────────────────────────────────────────────

export function buildAiBrainContext(
  customers: Customer[],
  allAppointments: CustomerAppointment[],
  allMessages: CustomerMessage[],
  staff: StaffMember[],
  services: ServiceDefinition[],
  timeOffRecords: TimeOffRecord[],
  rotas: RotaWeek[],
  today: Date = new Date(),
): AiBrainContext {

  const todayISO = todayStr(today);

  // ── Customer knowledge ────────────────────────────────────────────────────
  const customerKnowledge: CustomerKnowledge[] = customers.map(customer => {
    const appts    = allAppointments.filter(a => a.customerId === customer.id);
    const messages = allMessages.filter(m => m.customerId === customer.id);
    const prefs    = BOOKING_PREFERENCES[customer.id];

    const completed  = appts.filter(a => isCompletedStatus(a.status));
    const allPast    = appts.filter(a => isPastAppointment(a.status));
    const noShows    = appts.filter(a => isNoShowStatus(a.status)).length;
    const cancelled  = appts.filter(a => isCancelledStatus(a.status)).length;
    const upcoming   = appts
      .filter(a => isUpcomingStatus(a.status))
      .sort((a, b) => a.date.localeCompare(b.date));

    const insights    = computeCustomerInsights(appts, messages);
    const health      = computeHealthScore(insights, appts, prefs?.depositRequired ?? false);
    const tags        = generateCustomerTags(insights, appts, customer);
    const memory      = generateAiMemory(insights, appts, messages);
    const tierConfig  = HEALTH_TIER_CONFIG[health.tier];

    const lastCompleted = [...completed].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
    const nextAppt      = upcoming[0] ?? null;
    const totalSpend    = completed.reduce((s, a) => s + a.pricePence, 0);
    const avgSpend      = completed.length > 0 ? Math.round(totalSpend / completed.length) : 0;

    const cancelRate = allPast.length > 0 ? Math.round((cancelled / allPast.length) * 100) : 0;
    const noShowRate = allPast.length > 0 ? Math.round((noShows / allPast.length) * 100) : 0;

    const weeksSince = lastCompleted
      ? differenceInWeeks(today, parseISO(lastCompleted.date))
      : null;

    // Resolve preferred stylist id
    const prefStaffName = insights.preferredStylist.value !== "—"
      ? insights.preferredStylist.value
      : null;
    const prefStaffMember = prefStaffName
      ? staff.find(s => s.name === prefStaffName) ?? null
      : null;

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      status: customer.status,

      preferredStylist:   prefStaffName,
      preferredStylistId: prefStaffMember?.id ?? null,
      preferredService:   insights.preferredService.value !== "—" ? insights.preferredService.value : null,
      preferredDay:       insights.preferredDay.value !== "—" ? insights.preferredDay.value : null,
      preferredTime:      insights.preferredTime.value !== "—" ? insights.preferredTime.value : null,
      preferredContact:   insights.preferredContact.value !== "—" ? insights.preferredContact.value : null,

      totalVisits:              completed.length + appts.filter(a => isNoShowStatus(a.status)).length,
      weeksSinceLastVisit:      weeksSince,
      lastVisitDate:            lastCompleted?.date ?? null,
      lastVisitService:         lastCompleted?.service ?? null,
      nextAppointmentDate:      nextAppt?.date ?? null,
      nextAppointmentService:   nextAppt?.service ?? null,
      nextAppointmentStaff:     nextAppt?.staffName ?? null,
      averageSpendPence:        avgSpend,
      lifetimeSpendPence:       totalSpend,

      cancellationRatePct: cancelRate,
      noShowRatePct:       noShowRate,
      depositRequired:     prefs?.depositRequired ?? false,

      healthScore: health.score,
      healthTier:  tierConfig.label,
      tags:        tags.map(t => t.label),
      aiMemory:    memory.map(m => ({ fact: m.fact, confidence: m.confidence, category: m.category, emoji: m.emoji })),

      // Protected clinical (read-only)
      allergies:      customer.allergies ?? null,
      patchTestStatus: prefs?.patchTestStatus ?? "Unknown",
      hairNotes:       customer.hairColourNotes ?? null,
      internalNotes:   customer.internalNotes ?? null,

      upcomingAppointments: upcoming.slice(0, 5).map(a => toRef(a, customer.name)),
      recentAppointments:   [...allPast]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6)
        .map(a => toRef(a, customer.name)),
    };
  });

  // ── Staff knowledge ───────────────────────────────────────────────────────
  const stafKnowledge: StaffKnowledge[] = staff.map(sm => {
    const timeOff = timeOffRecords.filter(r => r.staffId === sm.id && isActiveRecord(r));

    // Simple "available today" check: not on time-off AND today is a working day
    const todayDow = today.toLocaleDateString("en-GB", { weekday: "long" }).toLowerCase() as keyof typeof sm.availability;
    const todayAvail = sm.availability[todayDow];
    const onLeaveToday = timeOff.some(r => recordCoversDate(r, todayISO));
    const availableToday = !onLeaveToday && (todayAvail?.enabled ?? false);

    const upcoming = allAppointments
      .filter(a => a.staffId === sm.id && isUpcomingStatus(a.status))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 10)
      .map(a => {
        const cust = customers.find(c => c.id === a.customerId);
        return toRef(a, cust?.name ?? "Unknown");
      });

    // Customers who prefer this staff member (from completed appointments or explicit preference)
    const regularCustomers = customerKnowledge
      .filter(ck => ck.preferredStylistId === sm.id)
      .map(ck => {
        const visitCount = allAppointments.filter(
          a => a.staffId === sm.id && a.customerId === ck.id && isCompletedStatus(a.status),
        ).length;
        return { customerId: ck.id, name: ck.name, visitCount };
      })
      .sort((a, b) => b.visitCount - a.visitCount);

    return {
      id: sm.id,
      name: sm.name,
      role: sm.role,
      colorHex: sm.colorHex,
      phone: sm.phone,
      email: sm.email,
      services: sm.services,
      workingDays: sm.workingDays,
      availableToday,
      activeTimeOff: timeOff.map(r => ({
        id: r.id,
        startDate: r.startDate,
        endDate: r.endDate,
        type: r.type,
        reason: r.reason,
      })),
      upcomingAppointments: upcoming,
      regularCustomers,
    };
  });

  // ── Service knowledge ─────────────────────────────────────────────────────
  const serviceKnowledge: ServiceKnowledge[] = services.map(svc => ({
    ...svc,
    staffWhoPerform: staff.filter(sm => sm.services.includes(svc.name)).map(sm => sm.name),
  }));

  // ── Intelligence alerts ───────────────────────────────────────────────────
  const lapsedCustomers = customerKnowledge
    .filter(ck =>
      ck.weeksSinceLastVisit !== null &&
      ck.weeksSinceLastVisit >= 8 &&
      ck.nextAppointmentDate === null,
    )
    .map(ck => ({
      customerId: ck.id,
      name: ck.name,
      weeksSince: ck.weeksSinceLastVisit!,
      phone: ck.phone,
    }))
    .sort((a, b) => b.weeksSince - a.weeksSince);

  const customersNeedingPatchTest = customerKnowledge.filter(ck => {
    const patchLower = ck.patchTestStatus.toLowerCase();
    return patchLower.includes("required") || patchLower.includes("overdue");
  }).map(ck => ({
    customerId: ck.id,
    name: ck.name,
    reason: ck.patchTestStatus,
    phone: ck.phone,
  }));

  const cancellationRisks = customerKnowledge
    .filter(ck => ck.cancellationRatePct >= 20 && ck.totalVisits >= 3)
    .map(ck => ({ customerId: ck.id, name: ck.name, cancelRate: ck.cancellationRatePct }))
    .sort((a, b) => b.cancelRate - a.cancelRate);

  const noShowRisks = customerKnowledge
    .filter(ck => ck.noShowRatePct >= 15 && ck.totalVisits >= 2)
    .map(ck => ({ customerId: ck.id, name: ck.name, noShowRate: ck.noShowRatePct }))
    .sort((a, b) => b.noShowRate - a.noShowRate);

  const staffCapabilityMatrix = serviceKnowledge
    .filter(s => s.staffWhoPerform.length > 0)
    .map(s => ({ service: s.name, staff: s.staffWhoPerform }));

  const cutoff30 = format(addDays(today, -30), "yyyy-MM-dd");
  const cutoff14 = format(addDays(today, 14), "yyyy-MM-dd");

  const upcomingAppointmentsAll = allAppointments
    .filter(a => isUpcomingStatus(a.status) && a.date >= todayISO && a.date <= cutoff14)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .map(a => {
      const cust = customers.find(c => c.id === a.customerId);
      return toRef(a, cust?.name ?? "Unknown");
    });

  const recentCancellationsAndNoShows = allAppointments
    .filter(a =>
      (isCancelledStatus(a.status) || isNoShowStatus(a.status)) &&
      a.date >= cutoff30 && a.date <= todayISO,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(a => {
      const cust = customers.find(c => c.id === a.customerId);
      return toRef(a, cust?.name ?? "Unknown");
    });

  // ── Business rules ────────────────────────────────────────────────────────
  const rules: BusinessRule[] = [
    {
      id: "rule-no-colour-autobook",
      category: "booking",
      rule: "Never auto-book colour services without a patch test confirmation",
      rationale: "Colour services (Highlights, Balayage, Full Colour, Colour Correction) require a patch test to be on record. Booking without confirmation creates a health & safety risk.",
      enforcedBy: "ai",
    },
    {
      id: "rule-patch-test",
      category: "health-and-safety",
      rule: "Patch test must be confirmed before any colour treatment",
      rationale: "PPD and other dye allergens can cause severe reactions. UK law requires allergy testing before chemical services.",
      enforcedBy: "system",
    },
    {
      id: "rule-deposit-colour",
      category: "financial",
      rule: "Deposit required for services lasting over 2 hours",
      rationale: "Colour services are time-intensive and result in significant lost revenue if cancelled last-minute. Deposit policy reduces risk.",
      enforcedBy: "staff",
    },
    {
      id: "rule-noshow-deposit",
      category: "financial",
      rule: "Clients with a no-show record must pay a deposit on all future bookings",
      rationale: "No-shows result in unrecoverable lost time. Deposit requirement disincentivises repeat no-shows.",
      enforcedBy: "ai",
    },
    {
      id: "rule-late-cancel",
      category: "financial",
      rule: "Cancellations within 24 hours may incur a 50% charge",
      rationale: "Short-notice cancellations cannot be filled at short notice. The charge partially covers the cost.",
      enforcedBy: "staff",
    },
    {
      id: "rule-no-walk-in-colour",
      category: "operational",
      rule: "Samantha does not take walk-in clients for colour services",
      rationale: "Colour services require preparation (formulas, timing) and cannot be safely performed as walk-ins.",
      enforcedBy: "staff",
    },
    {
      id: "rule-ai-suggest-not-confirm",
      category: "ai-behaviour",
      rule: "AI may suggest appointments but must not confirm without human review when requiresConfirmation is true",
      rationale: "Weeks with no confirmed rota require manual salon confirmation. The AI must surface this to the user rather than auto-confirming.",
      enforcedBy: "system",
    },
    {
      id: "rule-no-clinical-edit",
      category: "ai-behaviour",
      rule: "AI must never auto-modify allergy, medical, or clinical fields",
      rationale: "Clinical data requires professional review. Auto-modification could result in dangerous inaccuracies.",
      enforcedBy: "system",
    },
  ];

  // ── Meta ──────────────────────────────────────────────────────────────────
  const meta: BrainMeta = {
    compiledAt: new Date().toISOString(),
    dataAsOf: todayISO,
    customerCount: customers.length,
    staffCount: staff.length,
    serviceCount: services.length,
    upcomingAppointmentCount: upcomingAppointmentsAll.length,
    totalAppointmentsIndexed: allAppointments.length,
  };

  return {
    meta,
    staff: stafKnowledge,
    services: serviceKnowledge,
    customers: customerKnowledge,
    intelligence: {
      lapsedCustomers,
      customersNeedingPatchTest,
      cancellationRisks,
      noShowRisks,
      staffCapabilityMatrix,
      upcomingAppointments: upcomingAppointmentsAll,
      recentCancellationsAndNoShows,
    },
    rules,
  };
}

// ─── Query functions ───────────────────────────────────────────────────────────
// These are the functions future AI conversations will call.
// Each returns a structured result, not a string — the conversation layer
// formats the result into natural language.

/** Find a customer by name (case-insensitive, partial match). */
export function queryCustomerByName(
  brain: AiBrainContext,
  name: string,
): CustomerKnowledge | null {
  const q = name.toLowerCase();
  return (
    brain.customers.find(c => c.name.toLowerCase() === q) ??
    brain.customers.find(c => c.name.toLowerCase().includes(q)) ??
    null
  );
}

/** Find which staff members can perform a given service. */
export function queryStaffForService(
  brain: AiBrainContext,
  serviceName: string,
): StaffKnowledge[] {
  const q = serviceName.toLowerCase();
  const svc = brain.services.find(s => s.name.toLowerCase().includes(q));
  if (!svc) return [];
  return brain.staff.filter(sm => sm.services.some(s => s.toLowerCase().includes(q)));
}

/** Find customers who have not visited in at least `minWeeks` weeks and have no upcoming appointment. */
export function queryLapsedCustomers(
  brain: AiBrainContext,
  minWeeks = 8,
): CustomerKnowledge[] {
  return brain.customers
    .filter(c =>
      c.weeksSinceLastVisit !== null &&
      c.weeksSinceLastVisit >= minWeeks &&
      c.nextAppointmentDate === null,
    )
    .sort((a, b) => (b.weeksSinceLastVisit ?? 0) - (a.weeksSinceLastVisit ?? 0));
}

/** Find customers whose patch test status indicates it is required or overdue. */
export function queryCustomersNeedingPatchTest(
  brain: AiBrainContext,
): CustomerKnowledge[] {
  return brain.customers.filter(c => {
    const p = c.patchTestStatus.toLowerCase();
    return p.includes("required") || p.includes("overdue");
  });
}

/** Return the preferred (or most-visited) stylist for a customer. */
export function queryCustomerPreferredStylist(
  brain: AiBrainContext,
  customerId: number,
): StaffKnowledge | null {
  const customer = brain.customers.find(c => c.id === customerId);
  if (!customer?.preferredStylistId) return null;
  return brain.staff.find(s => s.id === customer.preferredStylistId) ?? null;
}

/**
 * Suggest customers who could fill a cancellation slot.
 * Prioritises: prefer the same service, no upcoming appointment, lapsed customers first.
 */
export function queryCancellationFillCandidates(
  brain: AiBrainContext,
  date: string,
  serviceName: string,
): CustomerKnowledge[] {
  return brain.customers
    .filter(c =>
      c.nextAppointmentDate === null &&           // no upcoming booking
      c.noShowRatePct < 30 &&                    // not a chronic no-show
      c.depositRequired === false,               // no outstanding deposit issues
    )
    .map(c => ({
      customer: c,
      score:
        (c.preferredService?.toLowerCase().includes(serviceName.toLowerCase()) ? 3 : 0) +
        (c.weeksSinceLastVisit !== null && c.weeksSinceLastVisit >= 6 ? 2 : 0) +
        (c.status === "vip" ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map(r => r.customer);
}

/**
 * Find available time slots for a staff member on a given date.
 * Wraps the availability engine with the brain's knowledge of rotas, time-off, and appointments.
 *
 * NOTE: This function requires the raw rotas and timeOffRecords — pass them from your data context.
 * The brain stores knowledge summaries, not the raw scheduling primitives.
 */
export function queryOpenSlotsForStaff(
  brain: AiBrainContext,
  staffId: number,
  date: string,
  durationMins: number,
  rotas: RotaWeek[],
  timeOffRecords: TimeOffRecord[],
): string[] {
  const staffAppts = brain.customers
    .flatMap(c => c.upcomingAppointments)
    .filter(a => {
      const sm = brain.staff.find(s => s.name === a.customerName);
      return sm?.id === staffId;
    });

  return findAvailableSlots(
    staffId,
    date,
    durationMins,
    {
      rotas,
      timeOffRecords,
      appointments: staffAppts.map(a => ({
        staffId,
        start: new Date(`${a.date}T${a.startTime}`),
        end:   new Date(`${a.date}T${a.endTime}`),
        type: "booked",
        status: a.status,
      })),
    },
  );
}

/**
 * Answer "who can fill the cancellation tomorrow?" —
 * combines cancellation fill candidates with their preferred contact method.
 */
export interface CancellationFillResult {
  customer: CustomerKnowledge;
  contactMethod: string;
  reason: string;
}

export function queryBestCancellationFills(
  brain: AiBrainContext,
  date: string,
  serviceName: string,
): CancellationFillResult[] {
  return queryCancellationFillCandidates(brain, date, serviceName)
    .slice(0, 5)
    .map(c => {
      const reasons: string[] = [];
      if (c.preferredService?.toLowerCase().includes(serviceName.toLowerCase())) {
        reasons.push(`books ${c.preferredService}`);
      }
      if (c.weeksSinceLastVisit !== null && c.weeksSinceLastVisit >= 6) {
        reasons.push(`${c.weeksSinceLastVisit} weeks since last visit`);
      }
      if (c.status === "vip") reasons.push("VIP customer");

      return {
        customer: c,
        contactMethod: c.preferredContact ?? "SMS",
        reason: reasons.join(" · ") || "Available and no upcoming appointment",
      };
    });
}
