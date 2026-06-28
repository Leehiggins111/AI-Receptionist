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
import {
  isCompletedStatus, isCancelledStatus, isNoShowStatus, isPastAppointment,
} from "@/data/customers";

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

export type AiMemoryCategory =
  | "stylist"
  | "booking"
  | "service"
  | "spend"
  | "behaviour"
  | "communication";

export interface AiMemoryEntry {
  id: string;
  category: AiMemoryCategory;
  emoji: string;
  fact: string;           // Human-readable sentence
  confidence: number;     // 0–100
  basis: string;          // e.g. "6 of 7 past visits"
  learnedAt: string;      // ISO timestamp — when last confirmed by data
}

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

  const completed   = appointments.filter(a => isCompletedStatus(a.status));
  const cancelled   = appointments.filter(a => isCancelledStatus(a.status));
  const noShowAppts = appointments.filter(a => isNoShowStatus(a.status));
  const allPast     = appointments.filter(a => isPastAppointment(a.status));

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

// ─── AI Summary generator ─────────────────────────────────────────────────────
// Converts computed CustomerInsights into natural language bullet points.
// Drop-in replacement point: swap this function body with an async OpenAI call
// when you're ready — the return type (string[]) stays identical for consumers.

interface CustomerSummaryContext {
  status: string;           // CustomerStatus
  preferredService?: string;
}

export function generateAiSummary(
  insights: CustomerInsights,
  customer: CustomerSummaryContext,
): string[] {
  const bullets: string[] = [];
  const has = (field: InsightField) => field.confidence > 0 && field.value !== "—";

  // ── Preferred stylist + service ───────────────────────────────────────────
  const stylistOk  = insights.preferredStylist.confidence >= 60;
  const serviceOk  = insights.preferredService.confidence >= 50;
  if (stylistOk && serviceOk) {
    bullets.push(
      `Prefers ${insights.preferredStylist.value} for ${insights.preferredService.value.toLowerCase()} appointments.`,
    );
  } else if (stylistOk) {
    bullets.push(`Prefers ${insights.preferredStylist.value} for all appointments.`);
  } else if (serviceOk) {
    bullets.push(`Most frequently books ${insights.preferredService.value.toLowerCase()}.`);
  }

  // ── Booking interval ──────────────────────────────────────────────────────
  if (has(insights.avgBookingInterval)) {
    bullets.push(`Usually books every ${insights.avgBookingInterval.value.replace("~", "").trim()}.`);
  }

  // ── Preferred day + time ──────────────────────────────────────────────────
  const dayOk  = insights.preferredDay.confidence >= 50;
  const timeOk = insights.preferredTime.confidence >= 50;
  if (dayOk && timeOk) {
    bullets.push(
      `Normally books ${insights.preferredDay.value} ${insights.preferredTime.value.toLowerCase()}s.`,
    );
  } else if (dayOk) {
    bullets.push(`Typically visits on ${insights.preferredDay.value}.`);
  } else if (timeOk) {
    bullets.push(`Prefers ${insights.preferredTime.value.toLowerCase()} appointments.`);
  }

  // ── Average spend ─────────────────────────────────────────────────────────
  if (has(insights.avgSpend)) {
    bullets.push(`Average spend is ${insights.avgSpend.value} per visit.`);
  }

  // ── Loyalty / status ──────────────────────────────────────────────────────
  if (customer.status === "vip") {
    bullets.push("VIP customer — one of our most valued clients.");
  } else {
    const tier = insights.loyaltyLevel.value as LoyaltyTier;
    if (tier === "Platinum") bullets.push("Platinum loyalty tier — our most loyal client group.");
    else if (tier === "Gold")   bullets.push("Gold loyalty tier — consider an exclusive package offer.");
    else if (tier === "Silver") bullets.push("Silver loyalty tier — a loyalty reward may encourage more frequent visits.");
    else if (tier === "Bronze") bullets.push("Building loyalty — currently at Bronze tier.");
    else                        bullets.push("New customer — a welcome follow-up message is recommended.");
  }

  // ── Reliability ───────────────────────────────────────────────────────────
  const cancelPct  = parseFloat(insights.cancellationRate.value) || 0;
  const noShowPct  = parseFloat(insights.noShowRate.value) || 0;
  if (insights.cancellationRate.confidence > 0 && noShowPct === 0 && cancelPct === 0) {
    bullets.push("Has never missed or cancelled an appointment.");
  } else if (insights.noShowRate.confidence > 0 && noShowPct === 0) {
    bullets.push("Has never missed an appointment.");
  }
  if (cancelPct > 20) {
    bullets.push(`Cancellation rate is ${insights.cancellationRate.value} — consider a deposit policy.`);
  }

  // ── Preferred contact channel ─────────────────────────────────────────────
  if (insights.preferredContact.confidence >= 55 && insights.preferredContact.value !== "Unknown") {
    bullets.push(`Responds well to ${insights.preferredContact.value} reminders.`);
  }

  // ── Personalised recommendation ───────────────────────────────────────────
  if (customer.status === "inactive") {
    bullets.push("Has not visited recently — a win-back offer or personal call is recommended.");
  } else if (insights.loyaltyLevel.value === "Platinum" || customer.status === "vip") {
    bullets.push("Recommend offering a seasonal treatment or priority booking privilege.");
  } else if (serviceOk && !insights.preferredService.value.toLowerCase().includes("colour")) {
    bullets.push("Has not had colour services — a consultation offer may be well received.");
  } else {
    bullets.push("Recommend confirming the next appointment at checkout.");
  }

  return bullets;
}

// ─── Health Score ─────────────────────────────────────────────────────────────

export type HealthTier = "excellent" | "good" | "average" | "at-risk";

export interface HealthFactor {
  label: string;
  score: number;
  maxScore: number;
}

export interface HealthScore {
  score: number;
  tier: HealthTier;
  reasons: string[];
  factors: HealthFactor[];
}

export const HEALTH_TIER_CONFIG: Record<HealthTier, {
  label: string;
  scoreColor: string;
  cardBg: string;
  cardBorder: string;
  barColor: string;
  textColor: string;
  headBg: string;
}> = {
  excellent: {
    label: "Excellent",
    scoreColor: "text-emerald-700",
    cardBg: "bg-emerald-50",
    cardBorder: "border-emerald-200",
    barColor: "bg-emerald-500",
    textColor: "text-emerald-800",
    headBg: "bg-emerald-100/60 border-b border-emerald-200",
  },
  good: {
    label: "Good",
    scoreColor: "text-blue-700",
    cardBg: "bg-blue-50",
    cardBorder: "border-blue-200",
    barColor: "bg-blue-500",
    textColor: "text-blue-800",
    headBg: "bg-blue-100/60 border-b border-blue-200",
  },
  average: {
    label: "Average",
    scoreColor: "text-amber-700",
    cardBg: "bg-amber-50",
    cardBorder: "border-amber-200",
    barColor: "bg-amber-500",
    textColor: "text-amber-800",
    headBg: "bg-amber-100/60 border-b border-amber-200",
  },
  "at-risk": {
    label: "At Risk",
    scoreColor: "text-red-700",
    cardBg: "bg-red-50",
    cardBorder: "border-red-200",
    barColor: "bg-red-500",
    textColor: "text-red-800",
    headBg: "bg-red-100/60 border-b border-red-200",
  },
};

/**
 * Computes a 0–100 health score across 8 weighted factors.
 * Pass `today` to pin the date (useful for tests); defaults to new Date().
 */
export function computeHealthScore(
  insights: CustomerInsights,
  appointments: CustomerAppointment[],
  depositRequired: boolean,
  today: Date = new Date(),
): HealthScore {
  const factors: HealthFactor[] = [];
  const reasons: string[] = [];
  let total = 0;

  const completed = appointments.filter(a => isCompletedStatus(a.status));
  const allPast   = appointments.filter(a => isPastAppointment(a.status));

  // ── 1. Visit frequency · 20 pts ──────────────────────────────────────────
  {
    const raw   = insights.avgBookingInterval.value;
    const weeks = parseFloat(raw.replace("~", ""));
    let pts: number; let reason: string;
    if (insights.avgBookingInterval.confidence === 0 || isNaN(weeks)) {
      pts = 8;  reason = "Visit frequency not yet established.";
    } else if (weeks <= 4)  { pts = 20; reason = "Very frequent visitor."; }
    else if (weeks <= 6)    { pts = 17; reason = "Regular visitor."; }
    else if (weeks <= 10)   { pts = 13; reason = `Visits roughly every ${Math.round(weeks)} weeks.`; }
    else if (weeks <= 16)   { pts = 8;  reason = `Visits every ${Math.round(weeks)} weeks — less frequent.`; }
    else                    { pts = 3;  reason = "Infrequent visitor — long gaps between appointments."; }
    total += pts;
    factors.push({ label: "Visit frequency", score: pts, maxScore: 20 });
    reasons.push(reason);
  }

  // ── 2. Average spend · 15 pts ────────────────────────────────────────────
  {
    const avgPence = completed.length > 0
      ? completed.reduce((s, a) => s + a.pricePence, 0) / completed.length : 0;
    let pts: number; let reason: string;
    if (completed.length === 0) { pts = 5; reason = "No spend data available yet."; }
    else if (avgPence >= 10000) { pts = 15; reason = `Very high average spend of ${fmtGBP(Math.round(avgPence))} per visit.`; }
    else if (avgPence >= 7000)  { pts = 13; reason = `High average spend of ${fmtGBP(Math.round(avgPence))} per visit.`; }
    else if (avgPence >= 4500)  { pts = 10; reason = `Average spend of ${fmtGBP(Math.round(avgPence))} per visit.`; }
    else if (avgPence >= 2500)  { pts = 7;  reason = `Average spend of ${fmtGBP(Math.round(avgPence))} per visit.`; }
    else                        { pts = 3;  reason = `Lower average spend of ${fmtGBP(Math.round(avgPence))} per visit.`; }
    total += pts;
    factors.push({ label: "Average spend", score: pts, maxScore: 15 });
    reasons.push(reason);
  }

  // ── 3. Lifetime value · 10 pts ───────────────────────────────────────────
  {
    const lv = completed.reduce((s, a) => s + a.pricePence, 0);
    let pts: number; let reason: string;
    if (lv >= 100000)     { pts = 10; reason = `Exceptional lifetime value of ${fmtGBP(lv)}.`; }
    else if (lv >= 50000) { pts = 9;  reason = `Strong lifetime value of ${fmtGBP(lv)}.`; }
    else if (lv >= 20000) { pts = 7;  reason = `Lifetime spend of ${fmtGBP(lv)}.`; }
    else if (lv >= 5000)  { pts = 5;  reason = `Lifetime spend of ${fmtGBP(lv)}.`; }
    else                  { pts = 2;  reason = "Building lifetime value — early stage."; }
    total += pts;
    factors.push({ label: "Lifetime value", score: pts, maxScore: 10 });
    reasons.push(reason);
  }

  // ── 4. Cancellations · 15 pts ────────────────────────────────────────────
  {
    const cancelled  = appointments.filter(a => isCancelledStatus(a.status)).length;
    const cancelRate = allPast.length > 0 ? (cancelled / allPast.length) * 100 : 0;
    let pts: number; let reason: string;
    if (allPast.length === 0)   { pts = 10; reason = "No appointment history yet."; }
    else if (cancelled === 0)   { pts = 15; reason = "Never cancelled an appointment."; }
    else if (cancelRate <= 10)  { pts = 12; reason = `Low cancellation rate of ${Math.round(cancelRate)}%.`; }
    else if (cancelRate <= 20)  { pts = 8;  reason = `Cancellation rate of ${Math.round(cancelRate)}%.`; }
    else if (cancelRate <= 30)  { pts = 4;  reason = `Cancellation rate of ${Math.round(cancelRate)}% — consider a deposit.`; }
    else                        { pts = 1;  reason = `High cancellation rate of ${Math.round(cancelRate)}%.`; }
    total += pts;
    factors.push({ label: "Cancellations", score: pts, maxScore: 15 });
    reasons.push(reason);
  }

  // ── 5. No-shows · 15 pts ─────────────────────────────────────────────────
  {
    const noShows   = appointments.filter(a => isNoShowStatus(a.status)).length;
    const noShowRate = allPast.length > 0 ? (noShows / allPast.length) * 100 : 0;
    let pts: number; let reason: string;
    if (allPast.length === 0) { pts = 10; reason = "No attendance history yet."; }
    else if (noShows === 0)   { pts = 15; reason = "Never missed an appointment."; }
    else if (noShowRate <= 5) { pts = 10; reason = `Very low no-show rate of ${Math.round(noShowRate)}%.`; }
    else if (noShowRate <= 15){ pts = 6;  reason = `No-show rate of ${Math.round(noShowRate)}%.`; }
    else                      { pts = 2;  reason = `High no-show rate of ${Math.round(noShowRate)}%.`; }
    total += pts;
    factors.push({ label: "No-shows", score: pts, maxScore: 15 });
    reasons.push(reason);
  }

  // ── 6. Recency · 10 pts ──────────────────────────────────────────────────
  {
    const last = [...completed].sort((a, b) => b.date.localeCompare(a.date))[0];
    let pts: number; let reason: string;
    if (!last) { pts = 3; reason = "No completed visits recorded yet."; }
    else {
      const days  = differenceInDays(today, parseISO(last.date));
      const weeks = Math.round(days / 7);
      if (days <= 14)       { pts = 10; reason = `Very recent visit — ${days} day${days === 1 ? "" : "s"} ago.`; }
      else if (days <= 42)  { pts = 8;  reason = `Recent visit ${weeks} weeks ago.`; }
      else if (days <= 84)  { pts = 6;  reason = `Last visited ${weeks} weeks ago.`; }
      else if (days <= 168) { pts = 4;  reason = `Last visited ${Math.round(days / 30)} months ago.`; }
      else                  { pts = 1;  reason = `No visit in over ${Math.round(days / 30)} months — at risk of lapsing.`; }
    }
    total += pts;
    factors.push({ label: "Recency", score: pts, maxScore: 10 });
    reasons.push(reason);
  }

  // ── 7. Loyalty tier · 10 pts ─────────────────────────────────────────────
  {
    const tier = insights.loyaltyLevel.value as LoyaltyTier;
    const map: Record<string, { pts: number; reason: string }> = {
      Platinum: { pts: 10, reason: "Platinum loyalty tier — exceptional long-term client." },
      Gold:     { pts: 8,  reason: "Gold loyalty tier — highly committed client." },
      Silver:   { pts: 6,  reason: "Silver loyalty tier — strong, consistent loyalty." },
      Bronze:   { pts: 4,  reason: "Bronze loyalty tier — building a regular pattern." },
      New:      { pts: 2,  reason: "New customer — loyalty yet to be established." },
    };
    const { pts, reason } = map[tier] ?? { pts: 2, reason: "Loyalty not yet established." };
    total += pts;
    factors.push({ label: "Loyalty", score: pts, maxScore: 10 });
    reasons.push(reason);
  }

  // ── 8. Trust & deposit · 5 pts ───────────────────────────────────────────
  {
    const noShowCount = appointments.filter(a => isNoShowStatus(a.status)).length;
    let pts: number; let reason: string;
    if (!depositRequired)      { pts = 5; reason = "Trusted client — no deposit required."; }
    else if (noShowCount === 0){ pts = 3; reason = "Deposit in place; has always honoured bookings."; }
    else                       { pts = 1; reason = "Deposit in place with recorded no-shows."; }
    total += pts;
    factors.push({ label: "Trust & deposit", score: pts, maxScore: 5 });
    reasons.push(reason);
  }

  const score = Math.min(100, Math.max(0, Math.round(total)));
  const tier: HealthTier =
    score >= 85 ? "excellent"
    : score >= 70 ? "good"
    : score >= 50 ? "average"
    : "at-risk";

  return { score, tier, reasons, factors };
}

// ─── AI Customer Tags ─────────────────────────────────────────────────────────

export interface CustomerTag {
  id: string;
  label: string;
  classes: string; // full Tailwind pill classes (bg + text + border)
}

const COLOUR_KEYWORDS = ["colour", "color", "balayage", "highlights", "highlight", "tint", "bleach", "ombre", "root"];

/**
 * Derives behavioural tags automatically from computed insights + raw appointments.
 * Tags are deterministic — same inputs always produce the same set.
 * Designed to be searchable: expose `tag.id` or `tag.label` for future filtering.
 */
export function generateCustomerTags(
  insights: CustomerInsights,
  appointments: CustomerAppointment[],
  customer: { status: string },
  today: Date = new Date(),
): CustomerTag[] {
  const tags: CustomerTag[] = [];
  const push = (id: string, label: string, classes: string) =>
    tags.push({ id, label, classes });

  const completed  = appointments.filter(a => isCompletedStatus(a.status));
  const allPast    = appointments.filter(a => isPastAppointment(a.status));
  const cancelled  = appointments.filter(a => isCancelledStatus(a.status)).length;
  const noShows    = appointments.filter(a => isNoShowStatus(a.status)).length;
  const cancelRate = allPast.length > 0 ? (cancelled / allPast.length) * 100 : 0;
  const noShowRate = allPast.length > 0 ? (noShows  / allPast.length) * 100 : 0;

  const totalPence   = completed.reduce((s, a) => s + a.pricePence, 0);
  const avgPence     = completed.length > 0 ? totalPence / completed.length : 0;
  const apptMins = (a: CustomerAppointment) => {
    const [sh, sm] = a.startTime.split(":").map(Number);
    const [eh, em] = a.endTime.split(":").map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
  };
  const avgDuration  = completed.length > 0
    ? completed.reduce((s, a) => s + apptMins(a), 0) / completed.length : 0;

  const hasColour = completed.some(a =>
    COLOUR_KEYWORDS.some(k => a.service.toLowerCase().includes(k)),
  ) || COLOUR_KEYWORDS.some(k => insights.preferredService.value.toLowerCase().includes(k));

  const lastCompleted = [...completed].sort((a, b) => b.date.localeCompare(a.date))[0];
  const daysSinceLast = lastCompleted
    ? differenceInDays(today, parseISO(lastCompleted.date))
    : Infinity;

  const intervalWeeks = parseFloat(insights.avgBookingInterval.value.replace("~", ""));

  // ── Status / loyalty ─────────────────────────────────────────────────────
  if (customer.status === "vip") {
    push("vip", "VIP", "bg-amber-100 text-amber-800 border border-amber-300");
  }
  if (insights.loyaltyLevel.value === "New" && completed.length === 0) {
    push("new-client", "New Client", "bg-slate-100 text-slate-700 border border-slate-300");
  }
  if (daysSinceLast > 168 && customer.status !== "new") {
    push("lapsed", "Lapsed Client", "bg-zinc-100 text-zinc-700 border border-zinc-300");
  }

  // ── Visit pattern ─────────────────────────────────────────────────────────
  if (
    completed.length >= 4 &&
    insights.avgBookingInterval.confidence > 0 &&
    !isNaN(intervalWeeks) &&
    intervalWeeks <= 8
  ) {
    push("regular", "Regular", "bg-green-100 text-green-800 border border-green-300");
  }

  // ── Spend ─────────────────────────────────────────────────────────────────
  if (avgPence >= 7000 || totalPence >= 50000) {
    push("high-value", "High Value", "bg-emerald-100 text-emerald-800 border border-emerald-300");
  }

  // ── Service type ──────────────────────────────────────────────────────────
  if (hasColour) {
    push("colour-client", "Colour Client", "bg-violet-100 text-violet-800 border border-violet-300");
    push("patch-test", "Patch Test Required", "bg-yellow-100 text-yellow-800 border border-yellow-300");
  }

  // ── Preferred stylist ─────────────────────────────────────────────────────
  if (insights.preferredStylist.confidence >= 65) {
    push(
      "stylist-client",
      `${insights.preferredStylist.value}'s Client`,
      "bg-blue-100 text-blue-800 border border-blue-300",
    );
  }

  // ── Day preference ────────────────────────────────────────────────────────
  if (insights.preferredDay.confidence >= 50) {
    const d = insights.preferredDay.value;
    if (d === "Saturday" || d === "Sunday") {
      push("weekend", "Weekend Client", "bg-indigo-100 text-indigo-800 border border-indigo-300");
    }
  }

  // ── Time of day preference ────────────────────────────────────────────────
  if (insights.preferredTime.confidence >= 50) {
    const t = insights.preferredTime.value;
    if (t === "Morning") {
      push("morning", "Morning Client", "bg-sky-100 text-sky-800 border border-sky-300");
    } else if (t === "Afternoon") {
      push("afternoon", "Afternoon Client", "bg-orange-100 text-orange-800 border border-orange-300");
    } else if (t === "Evening") {
      push("evening", "Evening Client", "bg-purple-100 text-purple-800 border border-purple-300");
    }
  }

  // ── Appointment length ────────────────────────────────────────────────────
  if (avgDuration >= 120 || (hasColour && avgDuration >= 90)) {
    push("long-appt", "Long Appointment", "bg-teal-100 text-teal-800 border border-teal-300");
  }

  // ── Risk flags ────────────────────────────────────────────────────────────
  if (cancelRate >= 20 && allPast.length >= 3) {
    push("cancel-risk", "Cancellation Risk", "bg-red-100 text-red-800 border border-red-300");
  }
  if (noShowRate >= 15 && allPast.length >= 2) {
    push("noshow-risk", "No-Show Risk", "bg-rose-100 text-rose-800 border border-rose-300");
  }

  return tags;
}

// ─── AI Memory ────────────────────────────────────────────────────────────────
// Derives a structured list of learned facts from appointment history and
// messages. Each fact carries a confidence score and the evidence that backs it.
// Medical / allergy information is NEVER generated here — that stays in Notes.

export function generateAiMemory(
  insights: CustomerInsights,
  appointments: CustomerAppointment[],
  messages: CustomerMessage[],
): AiMemoryEntry[] {
  const entries: AiMemoryEntry[] = [];
  const completed = appointments.filter(a => isCompletedStatus(a.status));
  const allPast   = appointments.filter(a => isPastAppointment(a.status));
  const noShows   = appointments.filter(a => isNoShowStatus(a.status)).length;
  const cancelled = appointments.filter(a => isCancelledStatus(a.status)).length;
  const now       = new Date().toISOString();

  const add = (e: Omit<AiMemoryEntry, "learnedAt">) => {
    if (e.confidence > 0) entries.push({ ...e, learnedAt: now });
  };

  // ── Stylist preference ────────────────────────────────────────────────────
  if (insights.preferredStylist.confidence > 0 && insights.preferredStylist.value !== "—") {
    add({
      id: "stylist-preferred",
      category: "stylist",
      emoji: "✂️",
      fact: `Prefers ${insights.preferredStylist.value}`,
      confidence: insights.preferredStylist.confidence,
      basis: insights.preferredStylist.basis,
    });
  }

  // ── Preferred booking day ─────────────────────────────────────────────────
  if (insights.preferredDay.confidence > 0 && insights.preferredDay.value !== "—") {
    add({
      id: "booking-day",
      category: "booking",
      emoji: "📅",
      fact: `Normally books on ${insights.preferredDay.value}s`,
      confidence: insights.preferredDay.confidence,
      basis: insights.preferredDay.basis,
    });
  }

  // ── Preferred time of day ─────────────────────────────────────────────────
  if (insights.preferredTime.confidence > 0 && insights.preferredTime.value !== "—") {
    const tLabel = insights.preferredTime.value === "Morning"
      ? "prefers morning appointments"
      : insights.preferredTime.value === "Afternoon"
        ? "prefers afternoon appointments"
        : "sometimes books evening slots";
    add({
      id: "booking-time",
      category: "booking",
      emoji: "🕐",
      fact: `Typically ${tLabel}`,
      confidence: insights.preferredTime.confidence,
      basis: insights.preferredTime.basis,
    });
  }

  // ── Preferred service ─────────────────────────────────────────────────────
  if (insights.preferredService.confidence > 0 && insights.preferredService.value !== "—") {
    add({
      id: "service-preferred",
      category: "service",
      emoji: "💇",
      fact: `Usually books ${insights.preferredService.value}`,
      confidence: insights.preferredService.confidence,
      basis: insights.preferredService.basis,
    });
  }

  // ── Service variety ───────────────────────────────────────────────────────
  if (completed.length >= 3) {
    const unique = new Set(completed.map(a => a.service)).size;
    if (unique === 1) {
      add({
        id: "service-consistent",
        category: "service",
        emoji: "🎯",
        fact: "Always books the same service — no variation",
        confidence: conf(completed.length, completed.length, 4),
        basis: `Same service across all ${completed.length} visits`,
      });
    } else if (unique >= 3) {
      add({
        id: "service-variety",
        category: "service",
        emoji: "🎨",
        fact: "Mixes services across visits — open to variety",
        confidence: Math.min(55 + unique * 4, 78),
        basis: `${unique} different services across ${completed.length} visits`,
      });
    }
  }

  // ── Booking frequency ─────────────────────────────────────────────────────
  if (insights.avgBookingInterval.confidence > 0 && insights.avgBookingInterval.value !== "—") {
    add({
      id: "booking-frequency",
      category: "booking",
      emoji: "🔁",
      fact: `Typically returns every ${insights.avgBookingInterval.value}`,
      confidence: insights.avgBookingInterval.confidence,
      basis: insights.avgBookingInterval.basis,
    });
  }

  // ── Typical spend range ───────────────────────────────────────────────────
  if (completed.length >= 2) {
    const prices = completed.map(a => a.pricePence);
    const min    = Math.min(...prices);
    const max    = Math.max(...prices);
    const avg    = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length);
    const c      = conf(completed.length, completed.length + 2, 5);
    if (min === max) {
      add({
        id: "spend-consistent",
        category: "spend",
        emoji: "💷",
        fact: `Always spends ${fmtGBP(avg)} per visit`,
        confidence: c,
        basis: `Consistent across ${completed.length} visits`,
      });
    } else {
      add({
        id: "spend-range",
        category: "spend",
        emoji: "💷",
        fact: `Usually spends between ${fmtGBP(min)} and ${fmtGBP(max)}`,
        confidence: Math.min(c, 84),
        basis: `Average ${fmtGBP(avg)} · based on ${completed.length} visits`,
      });
    }
  }

  // ── Reliability ───────────────────────────────────────────────────────────
  if (allPast.length >= 2) {
    const noShowRate  = (noShows   / allPast.length) * 100;
    const cancelRate  = (cancelled / allPast.length) * 100;

    if (noShows === 0 && cancelled === 0) {
      add({
        id: "behaviour-reliable",
        category: "behaviour",
        emoji: "✅",
        fact: "Highly reliable — never missed or cancelled",
        confidence: conf(allPast.length, allPast.length, 4),
        basis: `All ${allPast.length} appointments honoured`,
      });
    } else if (noShows > 0) {
      add({
        id: "behaviour-noshow",
        category: "behaviour",
        emoji: "⚠️",
        fact: `No-show risk — ${Math.round(noShowRate)}% no-show rate`,
        confidence: Math.min(60 + noShows * 8, 90),
        basis: `${noShows} no-show${noShows > 1 ? "s" : ""} from ${allPast.length} appointments`,
      });
    } else if (cancelRate > 15) {
      add({
        id: "behaviour-cancels",
        category: "behaviour",
        emoji: "📋",
        fact: `Cancels occasionally — ${Math.round(cancelRate)}% cancellation rate`,
        confidence: Math.min(50 + cancelled * 7, 78),
        basis: `${cancelled} cancellation${cancelled > 1 ? "s" : ""} from ${allPast.length} appointments`,
      });
    }
  }

  // ── Holiday booking pattern ───────────────────────────────────────────────
  if (completed.length >= 3) {
    const holidayAppts = completed.filter(a => {
      const m = parseInt(a.date.split("-")[1], 10);
      return m === 12 || m === 1;
    });
    if (holidayAppts.length >= 2) {
      add({
        id: "behaviour-holiday",
        category: "behaviour",
        emoji: "🎄",
        fact: "Tends to book around the Christmas period",
        confidence: conf(holidayAppts.length, completed.length, 3),
        basis: `${holidayAppts.length} December/January visits on record`,
      });
    }
  }

  // ── Communication channel preference ─────────────────────────────────────
  if (insights.preferredContact.confidence > 0 && insights.preferredContact.value !== "—") {
    add({
      id: "comms-channel",
      category: "communication",
      emoji: "💬",
      fact: `Prefers ${insights.preferredContact.value} for reminders`,
      confidence: insights.preferredContact.confidence,
      basis: insights.preferredContact.basis,
    });
  }

  // ── Message response rate ─────────────────────────────────────────────────
  if (messages.length >= 2) {
    const inbound  = messages.filter(m => m.direction === "inbound").length;
    const outbound = messages.filter(m => m.direction === "outbound").length;
    if (outbound > 0 && inbound > 0) {
      const rate = Math.round((inbound / outbound) * 100);
      if (rate >= 70) {
        add({
          id: "comms-responsive",
          category: "communication",
          emoji: "📱",
          fact: "Replies promptly to messages",
          confidence: Math.min(50 + rate / 4, 88),
          basis: `${inbound} of ${outbound} outbound messages answered`,
        });
      } else if (outbound >= 3 && rate < 40) {
        add({
          id: "comms-low-response",
          category: "communication",
          emoji: "📵",
          fact: "Low message engagement — may prefer phone calls",
          confidence: Math.min(50 + (outbound - inbound) * 5, 76),
          basis: `${inbound} of ${outbound} outbound messages answered`,
        });
      }
    }
  }

  // Sort: highest confidence first, then alphabetically by id for stability
  return entries.sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
}
