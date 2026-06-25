/**
 * Customer Learning Engine
 * Pure computation — no React, no side effects.
 * Swap the static DEMO arrays for API calls when connecting a real backend.
 *
 * Future AI hook:
 *   async function enrichWithAI(insights: CustomerInsights, customer: Customer): Promise<CustomerInsights>
 */

import { differenceInDays, getDay, parseISO } from "date-fns";
import type { CustomerAppointment, CustomerMessage } from "@/data/customers";

// ─── Public types ─────────────────────────────────────────────────────────────

export interface InsightField {
  value: string;
  confidence: number;   // 0–100 integer
  basis: string;        // e.g. "Based on 5 of 6 past visits"
}

export interface CustomerInsights {
  preferredStylist:   InsightField;
  preferredService:   InsightField;
  preferredDay:       InsightField;
  preferredTime:      InsightField;
  avgBookingInterval: InsightField;
  avgSpend:           InsightField;
  lifetimeSpend:      InsightField;
  cancellationRate:   InsightField;
  noShowRate:         InsightField;
  preferredContact:   InsightField;
  loyaltyLevel:       InsightField;
}

export type LoyaltyTier = "New" | "Bronze" | "Silver" | "Gold" | "Platinum";

export const LOYALTY_COLOURS: Record<LoyaltyTier, string> = {
  New:      "text-slate-600  bg-slate-100  border-slate-200",
  Bronze:   "text-amber-700  bg-amber-50   border-amber-200",
  Silver:   "text-slate-700  bg-slate-200  border-slate-300",
  Gold:     "text-yellow-700 bg-yellow-50  border-yellow-200",
  Platinum: "text-violet-700 bg-violet-50  border-violet-200",
};

// ─── Internal helpers ─────────────────────────────────────────────────────────

type TimeSlot = "Morning" | "Afternoon" | "Evening";

function toTimeSlot(hhmm: string): TimeSlot {
  const h = parseInt(hhmm.split(":")[0], 10);
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  return "Evening";
}

const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday",
  "Thursday", "Friday", "Saturday",
] as const;

/** Statistical mode: returns the most frequent element and its count. */
function modeOf<T extends string | number>(items: T[]): { value: T; count: number } | null {
  if (items.length === 0) return null;
  const freq = new Map<string, { orig: T; count: number }>();
  for (const item of items) {
    const k = String(item);
    const prev = freq.get(k);
    freq.set(k, prev ? { orig: item, count: prev.count + 1 } : { orig: item, count: 1 });
  }
  let best: { orig: T; count: number } | null = null;
  for (const v of freq.values()) {
    if (!best || v.count > best.count) best = v;
  }
  return best ? { value: best.orig, count: best.count } : null;
}

/**
 * Confidence score with sample-size dampening.
 * rawConf  = (modeCount / total) × 100
 * sampleFactor = min(1, total / minSamples)
 * result   = rawConf × (0.35 + 0.65 × sampleFactor), capped at 99
 */
function conf(modeCount: number, total: number, minSamples: number): number {
  if (total === 0) return 0;
  const raw = (modeCount / total) * 100;
  const sf  = Math.min(1, total / minSamples);
  return Math.min(99, Math.round(raw * (0.35 + 0.65 * sf)));
}

/** Pence → "£X.XX" */
function fmtGBP(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

function noData(entity = "appointment"): InsightField {
  return { value: "—", confidence: 0, basis: `No ${entity} history yet` };
}

// ─── Engine ───────────────────────────────────────────────────────────────────

export function computeCustomerInsights(
  appointments: CustomerAppointment[],
  messages: CustomerMessage[],
): CustomerInsights {

  const completed  = appointments.filter(a => a.status === "completed");
  const cancelled  = appointments.filter(a => a.status === "cancelled");
  const noShowAppts = appointments.filter(a => a.status === "no-show");
  const allPast    = appointments.filter(a => a.status !== "upcoming");

  // ── Preferred stylist ──────────────────────────────────────────────────────
  const preferredStylist: InsightField = (() => {
    if (completed.length === 0) return noData();
    const m = modeOf(completed.map(a => a.staffName))!;
    return {
      value:      m.value,
      confidence: conf(m.count, completed.length, 5),
      basis:      `${m.count} of ${completed.length} past ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Preferred service ──────────────────────────────────────────────────────
  const preferredService: InsightField = (() => {
    if (completed.length === 0) return noData();
    const m = modeOf(completed.map(a => a.service))!;
    return {
      value:      m.value,
      confidence: conf(m.count, completed.length, 5),
      basis:      `${m.count} of ${completed.length} past ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Preferred day of week ──────────────────────────────────────────────────
  const preferredDay: InsightField = (() => {
    if (completed.length === 0) return noData();
    const days = completed.map(a => DAY_NAMES[getDay(parseISO(a.date))]);
    const m = modeOf(days)!;
    return {
      value:      `${m.value}s`,   // "Thursdays"
      confidence: conf(m.count, completed.length, 8),
      basis:      `${m.count} of ${completed.length} past ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Preferred time of day ──────────────────────────────────────────────────
  const preferredTime: InsightField = (() => {
    if (completed.length === 0) return noData();
    const slots = completed.map(a => toTimeSlot(a.startTime));
    const m = modeOf(slots)!;
    return {
      value:      m.value,
      confidence: conf(m.count, completed.length, 6),
      basis:      `${m.count} of ${completed.length} past ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Average booking interval ───────────────────────────────────────────────
  const avgBookingInterval: InsightField = (() => {
    const sorted = [...completed].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length < 2) {
      return { value: "—", confidence: 0, basis: "Need at least 2 visits to calculate" };
    }
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(differenceInDays(parseISO(sorted[i].date), parseISO(sorted[i - 1].date)));
    }
    const avgDays  = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    const avgWeeks = Math.round((avgDays / 7) * 10) / 10;
    // Confidence grows with number of intervals; plateaus at ~95%
    const c = Math.min(95, Math.round(50 + gaps.length * 7));
    return {
      value:      `~${avgWeeks} weeks`,
      confidence: c,
      basis:      `From ${gaps.length} booking ${gaps.length === 1 ? "interval" : "intervals"}`,
    };
  })();

  // ── Average spend ──────────────────────────────────────────────────────────
  const avgSpend: InsightField = (() => {
    if (completed.length === 0) return noData("completed appointment");
    const total = completed.reduce((s, a) => s + a.pricePence, 0);
    const avg   = Math.round(total / completed.length);
    return {
      value:      fmtGBP(avg),
      confidence: Math.min(97, 40 + completed.length * 9),
      basis:      `Across ${completed.length} completed ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Lifetime spend ─────────────────────────────────────────────────────────
  const lifetimeSpend: InsightField = (() => {
    const total = completed.reduce((s, a) => s + a.pricePence, 0);
    return {
      value:      fmtGBP(total),
      confidence: 100,
      basis:      `${completed.length} completed ${completed.length === 1 ? "visit" : "visits"}`,
    };
  })();

  // ── Cancellation rate ──────────────────────────────────────────────────────
  const cancellationRate: InsightField = (() => {
    if (allPast.length === 0) return noData();
    const rate = Math.round((cancelled.length / allPast.length) * 100);
    return {
      value:      `${rate}%`,
      confidence: 100,
      basis:      `${cancelled.length} cancelled of ${allPast.length} past ${allPast.length === 1 ? "appointment" : "appointments"}`,
    };
  })();

  // ── No-show rate ───────────────────────────────────────────────────────────
  const noShowRate: InsightField = (() => {
    if (allPast.length === 0) return noData();
    const rate = Math.round((noShowAppts.length / allPast.length) * 100);
    return {
      value:      `${rate}%`,
      confidence: 100,
      basis:      `${noShowAppts.length} no-shows of ${allPast.length} past ${allPast.length === 1 ? "appointment" : "appointments"}`,
    };
  })();

  // ── Preferred contact channel ──────────────────────────────────────────────
  const preferredContact: InsightField = (() => {
    if (messages.length === 0) {
      return { value: "Unknown", confidence: 0, basis: "No message history" };
    }
    const m = modeOf(messages.map(msg => msg.channel))!;
    const label = m.value === "sms" ? "SMS"
      : m.value === "whatsapp"      ? "WhatsApp"
      : "Email";
    return {
      value:      label,
      confidence: conf(m.count, messages.length, 4),
      basis:      `${m.count} of ${messages.length} interactions`,
    };
  })();

  // ── Loyalty level ──────────────────────────────────────────────────────────
  const loyaltyLevel: InsightField = (() => {
    const visits = completed.length;
    const tier: LoyaltyTier =
      visits === 0 ? "New"
      : visits <= 2  ? "New"
      : visits <= 6  ? "Bronze"
      : visits <= 12 ? "Silver"
      : visits <= 20 ? "Gold"
      : "Platinum";
    return {
      value:      tier,
      confidence: 100,
      basis:      `${visits} completed ${visits === 1 ? "visit" : "visits"}`,
    };
  })();

  return {
    preferredStylist,
    preferredService,
    preferredDay,
    preferredTime,
    avgBookingInterval,
    avgSpend,
    lifetimeSpend,
    cancellationRate,
    noShowRate,
    preferredContact,
    loyaltyLevel,
  };
}
