import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import {
  DEMO_CONVERSATIONS,
  STATUS_CONFIG,
  type Conversation,
  type ConversationMessage,
  type ConversationIntent,
  type JourneyStage,
  type MessageStatus,
  type PendingAction,
  type BookingSuggestion,
  type TimelineSlot,
  type TimelineEvent,
  type TimelineEventType,
} from "@/data/messages";
import {
  DEMO_CUSTOMERS, BOOKING_PREFERENCES,
  DEMO_CUSTOMER_APPOINTMENTS, DEMO_CUSTOMER_MESSAGES,
} from "@/data/customers";
import { DEMO_STAFF }    from "@/data/staff";
import { DEMO_SERVICES } from "@/data/services";
import { DEMO_TIME_OFF } from "@/data/time-off";
import { buildAiBrainContext } from "@/lib/ai-brain";
import { useStaff }   from "@/contexts/staff-context";
import { useRota }    from "@/contexts/rota-context";
import { useTimeOff } from "@/contexts/time-off-context";
import {
  Search, Sparkles, CheckCircle2, AlertTriangle, CalendarDays,
  UserCheck, Send, Pencil, Phone, Clock, Tag, Users, Scissors,
  Star, MessageSquare, ChevronDown, ChevronUp, UserX, ShieldAlert,
  Info, CalendarCheck, RefreshCw, ExternalLink, CheckSquare, Square,
  ListChecks, Lightbulb, HelpCircle, PlusCircle, ClipboardList, Zap,
  Banknote, CreditCard, Brain, BookOpen, TriangleAlert, Bolt,
  StickyNote, Bell, Loader2, CalendarClock, Cpu, CircleCheck,
} from "lucide-react";
import { buildBookingTimelineEvents, checkRealAvailability } from "@/lib/booking-engine";
import { getWeekKey } from "@/data/rota";
import { buildBookingConfirmedNotifications } from "@/data/notifications";
import { useNotifications } from "@/contexts/notifications-context";
import { Button }   from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  format, parseISO, differenceInMinutes, differenceInHours,
  differenceInCalendarDays, isToday, isYesterday,
} from "date-fns";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-06-25T09:52:00Z");

function relativeShort(iso: string): string {
  const d = parseISO(iso);
  const mins = differenceInMinutes(NOW, d);
  const hrs  = differenceInHours(NOW, d);
  if (mins < 1)  return "just now";
  if (mins < 60) return `${mins}m`;
  if (hrs < 24 && isToday(d)) return `${hrs}h`;
  if (isYesterday(d)) return "Yesterday";
  return format(d, "d MMM");
}

function timeLabel(iso: string): string {
  const d = parseISO(iso);
  const mins = differenceInMinutes(NOW, d);
  const hrs  = differenceInHours(NOW, d);
  if (mins < 1)  return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (hrs < 24 && isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mm a")}`;
  const days = differenceInCalendarDays(NOW, d);
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return format(d, "d MMM yyyy");
}

function dayGroupLabel(iso: string): string {
  const d = parseISO(iso);
  if (isToday(d))     return "Today";
  if (isYesterday(d)) return "Yesterday";
  const days = differenceInCalendarDays(NOW, d);
  if (days < 14)  return format(d, "EEEE d MMMM");
  if (days < 60)  return format(d, "d MMMM yyyy");
  return format(d, "MMMM yyyy");
}

function avatarBg(name: string): string {
  const colors = ["#4F46E5","#7C3AED","#DB2777","#059669","#D97706","#0891B2","#DC2626","#2563EB"];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % colors.length;
  return colors[h];
}
function initials(name: string): string {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}
function time24ToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number); return h * 60 + m;
}
function minutesToDisplay(m: number): string {
  const h = Math.floor(m / 60), mn = m % 60, p = h >= 12 ? "pm" : "am";
  return `${h === 0 ? 12 : h > 12 ? h - 12 : h}:${mn.toString().padStart(2,"0")}${p}`;
}

// ─── Confidence colour ────────────────────────────────────────────────────────

function confidenceConfig(score: number) {
  if (score >= 90) return { label: "High Confidence",     tier: "high",   borderClass: "border-l-emerald-500", headerBg: "bg-emerald-50", scoreText: "text-emerald-700", barColor: "bg-emerald-500", pillBg: "bg-emerald-100", pillText: "text-emerald-800" } as const;
  if (score >= 70) return { label: "Moderate Confidence", tier: "medium", borderClass: "border-l-amber-500",   headerBg: "bg-amber-50",   scoreText: "text-amber-700",   barColor: "bg-amber-500",   pillBg: "bg-amber-100",   pillText: "text-amber-800"   } as const;
  return               { label: "Low Confidence",         tier: "low",    borderClass: "border-l-red-500",     headerBg: "bg-red-50",     scoreText: "text-red-700",     barColor: "bg-red-500",     pillBg: "bg-red-100",     pillText: "text-red-800"     } as const;
}

// ─── Status pill ──────────────────────────────────────────────────────────────

function StatusPill({ status }: { status: MessageStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ name, size = "md", color }: { name: string; size?: "sm"|"md"|"lg"; color?: string }) {
  const sz = size === "sm" ? "w-7 h-7 text-[10px]" : size === "lg" ? "w-11 h-11 text-sm" : "w-9 h-9 text-xs";
  return (
    <div className={`${sz} rounded-full flex items-center justify-center text-white font-bold shrink-0`}
      style={{ backgroundColor: color ?? avatarBg(name) }}>
      {initials(name)}
    </div>
  );
}

// ─── Event config ─────────────────────────────────────────────────────────────
// ALL class strings are static literals — no dynamic interpolation.

interface EventCfg {
  label: string;
  Icon: React.ElementType;
  dotBg: string;
  badgeBg: string;
  badgeText: string;
  cardBorder: string;
  cardBg: string;
  iconColor: string;
}

const EVENT_CFG: Record<TimelineEventType, EventCfg> = {
  customer_message:           { label: "Customer Message",          Icon: MessageSquare, dotBg: "bg-slate-400",   badgeBg: "bg-slate-100",   badgeText: "text-slate-700",   cardBorder: "border-slate-200",   cardBg: "bg-white",          iconColor: "text-slate-500"   },
  ai_draft:                   { label: "AI Draft Prepared",         Icon: Sparkles,      dotBg: "bg-indigo-500",  badgeBg: "bg-indigo-100",  badgeText: "text-indigo-700",  cardBorder: "border-indigo-200",  cardBg: "bg-indigo-50/40",   iconColor: "text-indigo-500"  },
  ai_sent:                    { label: "AI Reply Sent",             Icon: Send,          dotBg: "bg-indigo-600",  badgeBg: "bg-indigo-100",  badgeText: "text-indigo-700",  cardBorder: "border-indigo-200",  cardBg: "bg-indigo-50/40",   iconColor: "text-indigo-600"  },
  staff_reply:                { label: "Staff Reply",               Icon: UserCheck,     dotBg: "bg-blue-500",    badgeBg: "bg-blue-100",    badgeText: "text-blue-700",    cardBorder: "border-blue-200",    cardBg: "bg-blue-50/40",     iconColor: "text-blue-500"    },
  appointment_booked:         { label: "Appointment Booked",        Icon: CalendarCheck, dotBg: "bg-emerald-500", badgeBg: "bg-emerald-100", badgeText: "text-emerald-700", cardBorder: "border-emerald-200", cardBg: "bg-emerald-50/40",  iconColor: "text-emerald-600" },
  appointment_cancelled:      { label: "Appointment Cancelled",     Icon: TriangleAlert, dotBg: "bg-red-500",     badgeBg: "bg-red-100",     badgeText: "text-red-700",     cardBorder: "border-red-200",     cardBg: "bg-red-50/40",      iconColor: "text-red-500"     },
  appointment_rescheduled:    { label: "Appointment Rescheduled",   Icon: RefreshCw,     dotBg: "bg-amber-500",   badgeBg: "bg-amber-100",   badgeText: "text-amber-700",   cardBorder: "border-amber-200",   cardBg: "bg-amber-50/40",    iconColor: "text-amber-600"   },
  payment_received:           { label: "Payment Received",          Icon: CreditCard,    dotBg: "bg-emerald-500", badgeBg: "bg-emerald-100", badgeText: "text-emerald-700", cardBorder: "border-emerald-200", cardBg: "bg-emerald-50/40",  iconColor: "text-emerald-600" },
  deposit_requested:          { label: "Deposit Requested",         Icon: Banknote,      dotBg: "bg-amber-400",   badgeBg: "bg-amber-100",   badgeText: "text-amber-700",   cardBorder: "border-amber-200",   cardBg: "bg-amber-50/40",    iconColor: "text-amber-500"   },
  deposit_paid:               { label: "Deposit Paid",              Icon: CheckCircle2,  dotBg: "bg-emerald-500", badgeBg: "bg-emerald-100", badgeText: "text-emerald-700", cardBorder: "border-emerald-200", cardBg: "bg-emerald-50/40",  iconColor: "text-emerald-600" },
  ai_memory_updated:          { label: "AI Memory Updated",         Icon: Brain,         dotBg: "bg-violet-500",  badgeBg: "bg-violet-100",  badgeText: "text-violet-700",  cardBorder: "border-violet-200",  cardBg: "bg-violet-50/40",   iconColor: "text-violet-500"  },
  booking_preference_learned: { label: "Preference Learned",        Icon: BookOpen,      dotBg: "bg-violet-400",  badgeBg: "bg-violet-100",  badgeText: "text-violet-700",  cardBorder: "border-violet-200",  cardBg: "bg-violet-50/40",   iconColor: "text-violet-500"  },
  escalated_to_staff:         { label: "Escalated to Staff",        Icon: UserX,         dotBg: "bg-orange-500",  badgeBg: "bg-orange-100",  badgeText: "text-orange-700",  cardBorder: "border-orange-200",  cardBg: "bg-orange-50/40",   iconColor: "text-orange-500"  },
  smart_action_used:          { label: "Smart Action",              Icon: Bolt,          dotBg: "bg-indigo-400",  badgeBg: "bg-indigo-100",  badgeText: "text-indigo-700",  cardBorder: "border-indigo-200",  cardBg: "bg-indigo-50/40",   iconColor: "text-indigo-400"  },
  note_added:                 { label: "Note Added",                Icon: StickyNote,    dotBg: "bg-slate-400",   badgeBg: "bg-slate-100",   badgeText: "text-slate-600",   cardBorder: "border-slate-200",   cardBg: "bg-slate-50",       iconColor: "text-slate-400"   },
  booking_requested:          { label: "Booking Requested",         Icon: CalendarClock, dotBg: "bg-blue-500",    badgeBg: "bg-blue-100",    badgeText: "text-blue-700",    cardBorder: "border-blue-200",    cardBg: "bg-blue-50/40",     iconColor: "text-blue-500"    },
  availability_checked:       { label: "Availability Checked",      Icon: Cpu,           dotBg: "bg-indigo-400",  badgeBg: "bg-indigo-100",  badgeText: "text-indigo-700",  cardBorder: "border-indigo-200",  cardBg: "bg-indigo-50/30",   iconColor: "text-indigo-400"  },
  calendar_updated:           { label: "Calendar Updated",          Icon: CalendarCheck, dotBg: "bg-emerald-400", badgeBg: "bg-emerald-100", badgeText: "text-emerald-700", cardBorder: "border-emerald-200", cardBg: "bg-emerald-50/30",  iconColor: "text-emerald-500" },
};

// ─── Single timeline event card ───────────────────────────────────────────────

function TimelineEventCard({
  event,
  isLast,
  expanded,
  onToggle,
  isNew,
}: {
  event: TimelineEvent;
  isLast: boolean;
  expanded: boolean;
  onToggle: () => void;
  isNew?: boolean;
}) {
  const cfg     = EVENT_CFG[event.type];
  const IconEl  = cfg.Icon;
  const hasMore = !!(event.details?.length || (event.body && event.body.length > 120));
  const bodyShort = event.body && event.body.length > 120 ? event.body.slice(0, 117) + "…" : event.body;

  return (
    <div className={`flex gap-0 ${isNew ? "animate-slide-in-up" : ""}`}>
      {/* Left: dot + vertical line */}
      <div className="flex flex-col items-center w-8 shrink-0">
        <div className={`w-3 h-3 rounded-full border-2 border-white shadow-sm mt-0.5 shrink-0 ${cfg.dotBg}`} />
        {!isLast && <div className="w-px flex-1 bg-slate-200 mt-1 mb-0" />}
      </div>

      {/* Right: event card */}
      <div className={`flex-1 mb-3 min-w-0`}>
        <div
          className={`rounded-xl border ${cfg.cardBorder} ${cfg.cardBg} overflow-hidden shadow-sm`}
          style={{ marginLeft: "0px" }}
        >
          {/* Header row */}
          <div className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5 flex-wrap min-w-0">
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${cfg.badgeBg} ${cfg.badgeText}`}>
                <IconEl className={`w-3 h-3 ${cfg.iconColor}`} />
                {cfg.label}
              </span>
              {event.confidence !== undefined && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${confidenceConfig(event.confidence).pillBg} ${confidenceConfig(event.confidence).pillText}`}>
                  {event.confidence}% confidence
                </span>
              )}
              {event.actor && (
                <span className="text-[11px] text-slate-500 font-medium truncate">{event.actor}</span>
              )}
            </div>
            <span className="text-[10px] text-slate-400 shrink-0 font-medium whitespace-nowrap mt-0.5">
              {timeLabel(event.timestamp)}
            </span>
          </div>

          {/* Body */}
          {event.body && (
            <div className="px-4 pb-3 pt-0">
              <p className="text-[12px] text-slate-700 leading-relaxed">
                {expanded ? event.body : bodyShort}
              </p>
            </div>
          )}

          {/* Expandable details */}
          {expanded && event.details && event.details.length > 0 && (
            <div className="px-4 pb-3">
              <div className="bg-white/70 rounded-lg border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {event.details.map((d) => (
                  <div key={d.label} className="flex items-start justify-between gap-3 px-3 py-2">
                    <span className="text-[11px] font-semibold text-slate-500 shrink-0">{d.label}</span>
                    <span className="text-[11px] text-slate-800 text-right font-medium">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expand toggle */}
          {hasMore && (
            <button
              onClick={onToggle}
              className="w-full flex items-center gap-1.5 px-4 py-2 border-t border-slate-100 bg-white/50 hover:bg-white/80 transition-colors text-left"
            >
              {expanded
                ? <><ChevronUp   className="w-3 h-3 text-slate-400" /><span className="text-[11px] text-slate-500 font-medium">Show less</span></>
                : <><ChevronDown className="w-3 h-3 text-slate-400" /><span className="text-[11px] text-slate-500 font-medium">Show details</span></>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Activity feed (timeline) ─────────────────────────────────────────────────

function ConversationActivityFeed({ events, newEventIds }: {
  events: TimelineEvent[];
  newEventIds: Set<string>;
}) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpandedIds((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  // Group by calendar day
  const grouped: { dayKey: string; label: string; events: TimelineEvent[] }[] = [];
  for (const ev of events) {
    const dayKey = ev.timestamp.slice(0, 10);
    const last = grouped[grouped.length - 1];
    if (last?.dayKey === dayKey) {
      last.events.push(ev);
    } else {
      grouped.push({ dayKey, label: dayGroupLabel(ev.timestamp), events: [ev] });
    }
  }

  const allEvents = events;
  let globalIdx = 0;

  return (
    <div className="py-4">
      {grouped.map((group) => (
        <div key={group.dayKey}>
          <div className="flex items-center gap-3 mb-4 px-1">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap px-1">
              {group.label}
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          {group.events.map((ev) => {
            const currentIdx = globalIdx++;
            const isLast = currentIdx === allEvents.length - 1;
            return (
              <TimelineEventCard
                key={ev.id}
                event={ev}
                isLast={isLast}
                expanded={expandedIds.has(ev.id)}
                onToggle={() => toggle(ev.id)}
                isNew={newEventIds.has(ev.id)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ─── Customer Journey Strip ───────────────────────────────────────────────────

const JOURNEY_STAGES: { key: JourneyStage; label: string; Icon: React.ElementType }[] = [
  { key: "enquiry",       label: "Enquiry",       Icon: MessageSquare },
  { key: "booked",        label: "Booked",        Icon: CalendarCheck },
  { key: "confirmed",     label: "Confirmed",     Icon: CheckCircle2  },
  { key: "reminder_sent", label: "Reminder Sent", Icon: Bell          },
  { key: "checked_in",    label: "Checked In",    Icon: UserCheck     },
  { key: "completed",     label: "Completed",     Icon: Star          },
];

function CustomerJourneyStrip({ stage }: { stage: JourneyStage }) {
  const currentIdx = JOURNEY_STAGES.findIndex((s) => s.key === stage);
  return (
    <div className="px-6 py-3 bg-white border-b border-slate-100">
      <div className="flex items-center gap-0">
        {JOURNEY_STAGES.map((s, i) => {
          const isPast    = i < currentIdx;
          const isCurrent = i === currentIdx;
          const isLast    = i === JOURNEY_STAGES.length - 1;
          const IconEl    = s.Icon;
          return (
            <div key={s.key} className="flex items-center flex-1 min-w-0">
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div className={[
                  "w-7 h-7 rounded-full flex items-center justify-center transition-all",
                  isCurrent ? "bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200" : "",
                  isPast    ? "bg-emerald-500 text-white" : "",
                  !isCurrent && !isPast ? "bg-slate-100 text-slate-400" : "",
                ].join(" ")}>
                  <IconEl className="w-3 h-3" />
                </div>
                <span className={["text-[9px] font-semibold text-center leading-tight whitespace-nowrap",
                  isCurrent ? "text-indigo-700" : isPast ? "text-emerald-600" : "text-slate-400"].join(" ")}>
                  {s.label}
                </span>
              </div>
              {!isLast && (
                <div className={["flex-1 h-0.5 mx-1 mb-3", i < currentIdx ? "bg-emerald-400" : "bg-slate-200"].join(" ")} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Smart Actions Panel ──────────────────────────────────────────────────────

interface SmartActionDef { label: string; Icon: React.ElementType; primary?: boolean; text?: string; handler?: "needs_human"|"booked"; }

const SMART_ACTIONS: Record<ConversationIntent, SmartActionDef[]> = {
  appointment_request: [
    { label: "Book Appointment",       Icon: CalendarCheck, primary: true, handler: "booked" },
    { label: "Suggest Alternative",    Icon: RefreshCw,     text: "Hi! I've had a look and I'd like to suggest a couple of alternative times — would any of the following work?" },
    { label: "Ask for Deposit",        Icon: Banknote,      text: "To secure your appointment we'd need a small deposit — I can send you a payment link, shall I do that now?" },
    { label: "Escalate to Staff",      Icon: UserX,         handler: "needs_human" },
  ],
  reschedule: [
    { label: "Offer New Date",         Icon: CalendarDays,  primary: true, text: "Happy to help find a new slot. Here are some options — let me know which suits you best." },
    { label: "Check Rota",             Icon: ClipboardList, handler: "needs_human" },
    { label: "Add to Waiting List",    Icon: PlusCircle,    text: "I've added you to our waiting list and will be in touch as soon as something opens up!" },
    { label: "Escalate to Staff",      Icon: UserX,         handler: "needs_human" },
  ],
  cancellation: [
    { label: "Offer New Date",         Icon: CalendarDays,  primary: true, text: "So sorry to hear that! Would you like me to look at some alternative dates so we can rebook you in?" },
    { label: "Add to Waiting List",    Icon: PlusCircle,    text: "I've noted your cancellation and added you to our waiting list — we'll be in touch when a slot opens up." },
    { label: "Waive Cancellation Fee", Icon: CheckCircle2,  text: "Not to worry — on this occasion we're happy to waive the short-notice fee. We hope to see you again soon!" },
    { label: "Escalate to Staff",      Icon: UserX,         handler: "needs_human" },
  ],
  price_enquiry: [
    { label: "Send Price List",        Icon: ClipboardList, primary: true, text: "Here's a quick overview:\n\nCut & Blow Dry — £40 (60 min)\nDry Cut — £25 (30 min)\nBalayage — £120 (3 hrs)\n\nAll colour services require a patch test. Would you like to book in?" },
    { label: "Recommend Service",      Icon: Lightbulb,     text: "Based on what you've described, I think you'd love our balayage service with Samantha — perfect for a natural, sun-kissed look. Shall I tell you more?" },
    { label: "Ask Follow-up",          Icon: HelpCircle,    text: "Thanks for getting in touch! To point you in the right direction — are you looking for something low-maintenance, or a bigger change?" },
  ],
  new_customer: [
    { label: "Book Consultation",      Icon: CalendarCheck, primary: true, text: "Welcome! The best place to start is a free consultation with Samantha. Shall I book that in for you?" },
    { label: "Request Patch Test",     Icon: AlertTriangle, text: "Before any colour service we'll need a quick patch test — free and only a few minutes. Can you come in 48+ hours before your appointment?" },
    { label: "Send Welcome Info",      Icon: Send,          text: "Welcome to the salon! Here's a quick overview of how we work and what to expect at your first visit. Feel free to ask anything!" },
    { label: "Escalate to Staff",      Icon: UserX,         handler: "needs_human" },
  ],
  general_question: [
    { label: "Reply",                  Icon: Send,          primary: true, text: "Hi! Happy to help — " },
    { label: "Ask Follow-up",          Icon: HelpCircle,    text: "Thanks for getting in touch! Could you give me a little more detail so I can help you properly?" },
    { label: "Escalate",               Icon: UserX,         handler: "needs_human" },
  ],
};

const INTENT_LABELS: Record<ConversationIntent, { label: string; color: string }> = {
  appointment_request: { label: "Appointment Request", color: "text-indigo-700 bg-indigo-50 border-indigo-200" },
  reschedule:          { label: "Reschedule Request",  color: "text-violet-700 bg-violet-50 border-violet-200" },
  cancellation:        { label: "Cancellation",        color: "text-red-700    bg-red-50    border-red-200"    },
  price_enquiry:       { label: "Price Enquiry",       color: "text-amber-700  bg-amber-50  border-amber-200"  },
  new_customer:        { label: "New Customer",        color: "text-teal-700   bg-teal-50   border-teal-200"   },
  general_question:    { label: "General Question",    color: "text-slate-700  bg-slate-50  border-slate-200"  },
};

function SmartActionsPanel({ intent, rotaUnconfirmed, onSetReply, onNeedsHuman, onMarkBooked }: {
  intent: ConversationIntent;
  rotaUnconfirmed?: boolean;
  onSetReply: (t: string) => void;
  onNeedsHuman: () => void;
  onMarkBooked: () => void;
}) {
  const actions = SMART_ACTIONS[intent];
  const intentCfg = INTENT_LABELS[intent];
  function handle(a: SmartActionDef) {
    if (a.handler === "needs_human") { onNeedsHuman(); return; }
    if (a.handler === "booked") {
      // Block booking if the rota is not yet confirmed
      if (rotaUnconfirmed) return;
      onMarkBooked();
      return;
    }
    if (a.text) { onSetReply(a.text); }
  }
  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm mb-4">
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-700 to-slate-800">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[12px] font-bold text-white">Smart Actions</span>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intentCfg.color}`}>{intentCfg.label}</span>
      </div>
      {rotaUnconfirmed && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border-b border-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <p className="text-[11px] font-semibold text-amber-800">Rota unconfirmed — booking is blocked until the rota for this week is confirmed.</p>
        </div>
      )}
      <div className="px-4 py-3 bg-white flex flex-wrap gap-2">
        {actions.map((a) => {
          const ActionIcon = a.Icon;
          const isBookAction = a.handler === "booked";
          const blocked = isBookAction && rotaUnconfirmed;
          return (
            <button
              key={a.label}
              onClick={() => handle(a)}
              disabled={blocked}
              title={blocked ? "Cannot book — July rota not yet confirmed" : undefined}
              className={["inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-2 rounded-lg border transition-all",
                blocked
                  ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60"
                  : a.primary
                    ? "bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50"].join(" ")}>
              <ActionIcon className="w-3.5 h-3.5" />
              {a.label}
              {blocked && <span className="text-[10px] font-bold text-amber-600 ml-0.5">— Rota unconfirmed</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── AI Draft Card ────────────────────────────────────────────────────────────

function AiDraftCard({ message, onSend, onEdit, onEscalate }: {
  message: ConversationMessage;
  onSend: () => void;
  onEdit: (text: string) => void;
  onEscalate: () => void;
}) {
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const score = message.confidence ?? 75;
  const cfg   = confidenceConfig(score);
  const isLow = cfg.tier === "low";
  const steps = message.reasoningSteps ?? [];

  return (
    <div className={`rounded-xl border border-slate-200 border-l-4 ${cfg.borderClass} overflow-hidden shadow-sm mb-4`}>
      {isLow && (
        <div className="flex items-center gap-2.5 px-5 py-2.5 bg-red-600 text-white">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <p className="text-[12px] font-semibold">Human Review Recommended — confidence below 70%, please review carefully before sending.</p>
        </div>
      )}
      <div className={`${cfg.headerBg} px-5 py-4 border-b border-slate-200/70`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm shrink-0">
                <Sparkles className="w-3 h-3 text-white" />
              </div>
              <span className="text-[13px] font-bold text-slate-800">AI Draft Reply</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cfg.pillBg} ${cfg.pillText}`}>{cfg.label}</span>
            </div>
            <div className="flex items-start gap-2 ml-8">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <p className="text-[12px] text-slate-600 leading-snug italic">{message.reasoning ?? "AI-generated reply."}</p>
            </div>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1.5">
            <div className={`text-[28px] font-black leading-none ${cfg.scoreText}`}>{score}%</div>
            <div className="w-24 h-2 bg-white/70 rounded-full overflow-hidden border border-slate-200">
              <div className={`h-full rounded-full ${cfg.barColor}`} style={{ width: `${score}%` }} />
            </div>
            <p className={`text-[10px] font-semibold uppercase tracking-wide ${cfg.scoreText}`}>Confidence</p>
          </div>
        </div>
      </div>
      <div className="bg-white px-5 py-4">
        <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{message.content}</p>
      </div>
      {steps.length > 0 && (
        <div className="border-t border-slate-100">
          <button onClick={() => setReasoningOpen((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[12px] font-bold text-slate-700">Why did AI choose this reply?</span>
            </div>
            {reasoningOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {reasoningOpen && (
            <div className="px-5 pb-4 bg-amber-50/60 border-t border-amber-100">
              <ol className="mt-3 space-y-2.5">
                {steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-amber-200 text-amber-800 text-[10px] font-black flex items-center justify-center mt-0.5">{i + 1}</span>
                    <p className="text-[12px] text-slate-700 leading-snug">{step}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-3 pt-3 border-t border-amber-200 flex items-center gap-2">
                <div className={`text-[18px] font-black ${cfg.scoreText}`}>{score}%</div>
                <div className="flex-1 h-1.5 bg-amber-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${cfg.barColor}`} style={{ width: `${score}%` }} />
                </div>
                <span className={`text-[11px] font-semibold ${cfg.scoreText}`}>{cfg.label}</span>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2.5">
        <Button size="sm"
          className={`h-9 text-[12px] gap-2 px-4 font-semibold ${isLow ? "bg-slate-200 text-slate-600 hover:bg-slate-300" : "bg-emerald-600 hover:bg-emerald-700 shadow-sm"}`}
          onClick={onSend}>
          <CheckCircle2 className="w-3.5 h-3.5" /> Send Reply
        </Button>
        <Button size="sm" variant="outline" className="h-9 text-[12px] gap-2 px-4 font-semibold" onClick={() => onEdit(message.content)}>
          <Pencil className="w-3.5 h-3.5" /> Edit Reply
        </Button>
        <div className="flex-1" />
        <Button size="sm" variant={isLow ? "default" : "outline"}
          className={`h-9 text-[12px] gap-2 px-4 font-semibold ${isLow ? "bg-red-600 hover:bg-red-700 text-white shadow-sm" : "text-slate-600 border-slate-300 hover:bg-slate-100"}`}
          onClick={onEscalate}>
          <UserX className="w-3.5 h-3.5" /> Escalate to Human
        </Button>
      </div>
    </div>
  );
}

// ─── Booking Summary Card ─────────────────────────────────────────────────────

type SlotDisplay = "free"|"busy"|"selected"|"selected-span";
function computeTimeline(slots: TimelineSlot[], sel24: string, dur: number): (TimelineSlot & { displayStatus: SlotDisplay })[] {
  const selMin = time24ToMinutes(sel24), endMin = selMin + dur;
  return slots.map((s) => {
    const sm = time24ToMinutes(s.time);
    if (s.status === "busy") return { ...s, displayStatus: "busy" as const };
    if (sm === selMin)       return { ...s, displayStatus: "selected" as const };
    if (sm > selMin && sm < endMin) return { ...s, displayStatus: "selected-span" as const };
    return { ...s, displayStatus: "free" as const };
  });
}
const SLOT_COLORS: Record<SlotDisplay, string> = {
  free:            "bg-emerald-200 hover:bg-emerald-300 cursor-pointer",
  busy:            "bg-slate-300 cursor-default",
  selected:        "bg-indigo-600",
  "selected-span": "bg-indigo-400",
};
const BK_TYPE_LABELS = {
  booking:   { label: "New Booking",         bg: "bg-blue-100",   text: "text-blue-700"   },
  reschedule:{ label: "Reschedule",          bg: "bg-violet-100", text: "text-violet-700" },
  rebook:    { label: "Rebook After Cancel", bg: "bg-amber-100",  text: "text-amber-700"  },
} as const;

const BOOKING_CONFIRM_STEPS = [
  { label: "Booking Requested",     Icon: CalendarClock },
  { label: "Availability Checked",  Icon: Cpu           },
  { label: "Appointment Confirmed", Icon: CalendarCheck },
  { label: "Calendar Updated",      Icon: CalendarDays  },
  { label: "AI Memory Updated",     Icon: Brain         },
];

function BookingSummaryCard({
  suggestion,
  customerName,
  isConfirming,
  confirmStep,
  onConfirm,
  onOpenCalendar,
}: {
  suggestion: BookingSuggestion;
  customerName: string;
  isConfirming: boolean;
  confirmStep: number;
  onConfirm: () => void;
  onOpenCalendar: () => void;
}) {
  const [selTime24, setSelTime24] = useState(suggestion.primaryTime24);
  const [selTime,   setSelTime]   = useState(suggestion.primaryTime);
  const [showSchedule, setShowSchedule] = useState(false);
  const [selDateISO,   setSelDateISO]   = useState(suggestion.dateISO ?? "");
  const [selDateLabel, setSelDateLabel] = useState(suggestion.date);

  const { staff }                = useStaff();
  const { rotas }                = useRota();
  const { records: timeOffRecs } = useTimeOff();

  const tl = useMemo(() => computeTimeline(suggestion.timeline, selTime24, suggestion.duration), [suggestion.timeline, selTime24, suggestion.duration]);
  const typeCfg  = BK_TYPE_LABELS[suggestion.type];
  const price    = `£${(suggestion.pricePence / 100).toFixed(0)}`;
  const durLabel = suggestion.duration >= 60
    ? `${Math.floor(suggestion.duration / 60)}h${suggestion.duration % 60 > 0 ? ` ${suggestion.duration % 60}m` : ""}`
    : `${suggestion.duration} min`;
  const realCheck = useMemo(() => {
    const sid = suggestion.staffId;
    if (!sid || !selDateISO) return null;
    return checkRealAvailability({
      staffId:              sid,
      dateISO:              selDateISO,
      startTime24:          selTime24,
      durationMinutes:      suggestion.duration,
      staffList:            staff,
      rotas,
      timeOffRecords:       timeOffRecs,
      existingAppointments: DEMO_CUSTOMER_APPOINTMENTS,
    });
  }, [suggestion.staffId, selDateISO, selTime24, suggestion.duration, staff, rotas, timeOffRecs]);

  // Compute rota-confirmed state live from context rather than the stale static flag.
  // Treats any status other than "not_set" or "draft" as confirmed/published.
  const rotaUnconfirmed = useMemo(() => {
    if (!selDateISO) return suggestion.rotaUnconfirmed ?? false;
    const weekKey = getWeekKey(new Date(selDateISO + "T12:00:00"));
    const matched = rotas.find((r) => r.weekKey === weekKey);
    const isConfirmed = !!matched && matched.status !== "not_set" && matched.status !== "draft";
    return !isConfirmed;
  }, [selDateISO, rotas, suggestion.rotaUnconfirmed]);

  const isBlocked = rotaUnconfirmed || (realCheck !== null && !realCheck.available);

  function pick(t24: string, dateISO?: string, dateLabel?: string) {
    setSelTime24(t24);
    setSelTime(minutesToDisplay(time24ToMinutes(t24)));
    if (dateISO)   setSelDateISO(dateISO);
    if (dateLabel) setSelDateLabel(dateLabel);
  }

  // ── Confirmation progress view ─────────────────────────────────────────────
  if (isConfirming || confirmStep === 6) {
    const allDone = confirmStep === 6;
    return (
      <div className="rounded-xl border border-indigo-200 overflow-hidden shadow-md mb-6 animate-fade-in-scale">
        <div className={`flex items-center justify-between px-5 py-3 ${allDone ? "bg-emerald-600" : "bg-indigo-700"}`}>
          <div className="flex items-center gap-2">
            {allDone
              ? <CircleCheck className="w-4 h-4 text-white shrink-0" />
              : <Loader2 className="w-4 h-4 text-white shrink-0 animate-spin" />}
            <span className="text-[13px] font-bold text-white">
              {allDone ? "Appointment Confirmed!" : "Confirming Appointment…"}
            </span>
          </div>
          {allDone && (
            <span className="text-[11px] font-semibold text-emerald-100 bg-emerald-700 px-2.5 py-0.5 rounded-full">
              ✓ All steps complete
            </span>
          )}
        </div>
        <div className="px-5 py-3 bg-white border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
              style={{ backgroundColor: suggestion.staffColor }}>
              {initials(suggestion.staffName)}
            </div>
            <div>
              <p className="text-[13px] font-bold text-slate-900">{suggestion.staffName} · {suggestion.service}</p>
              <p className="text-[12px] text-slate-500">{suggestion.date} · {selTime} · {durLabel} · {price}</p>
            </div>
          </div>
        </div>
        <div className="px-5 py-4 bg-slate-50 space-y-2.5">
          {BOOKING_CONFIRM_STEPS.map((step, idx) => {
            const stepNum  = idx + 1;
            const isDone   = confirmStep > stepNum;
            const isActive = confirmStep === stepNum;
            const StepIcon = step.Icon;
            return (
              <div key={step.label} className={`flex items-center gap-3 transition-all duration-300 ${(isDone || isActive) ? "opacity-100" : "opacity-30"}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${isDone ? "bg-emerald-500" : isActive ? "bg-indigo-600" : "bg-slate-200"}`}>
                  {isDone
                    ? <CheckCircle2 className="w-4 h-4 text-white" />
                    : isActive
                      ? <StepIcon className="w-3.5 h-3.5 text-white animate-step-pulse" />
                      : <StepIcon className="w-3.5 h-3.5 text-slate-400" />}
                </div>
                <span className={`text-[12px] font-semibold ${isDone ? "text-emerald-700" : isActive ? "text-indigo-700" : "text-slate-400"}`}>
                  {step.label}
                </span>
                {isDone   && <span className="text-[10px] text-emerald-600 font-bold ml-auto">✓</span>}
                {isActive && <Loader2 className="w-3 h-3 text-indigo-500 animate-spin ml-auto" />}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Normal view ────────────────────────────────────────────────────────────
  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm mb-6">

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-slate-800">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-[13px] font-bold text-white">AI Booking Suggestion</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${typeCfg.bg} ${typeCfg.text}`}>
            {typeCfg.label}
          </span>
          {rotaUnconfirmed ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
              <AlertTriangle className="w-3 h-3" /> Rota Unconfirmed
            </span>
          ) : realCheck !== null && !realCheck.available ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
              <AlertTriangle className="w-3 h-3" /> Slot Unavailable
            </span>
          ) : realCheck !== null && realCheck.available ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="w-3 h-3" /> Available
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
              Checking…
            </span>
          )}
        </div>
      </div>

      {/* Booking Summary Grid */}
      <div className="bg-white border-b border-slate-100">
        <div className="px-5 pt-4 pb-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Booking Summary</p>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Users className="w-3.5 h-3.5 text-slate-400" />Customer
              </span>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center text-white text-[8px] font-bold">
                  {initials(customerName)}
                </div>
                <span className="text-[12px] font-semibold text-slate-800">{customerName}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Scissors className="w-3.5 h-3.5 text-slate-400" />Stylist
              </span>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: suggestion.staffColor }} />
                <span className="text-[12px] font-semibold text-slate-800">{suggestion.staffName}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-slate-400" />Service
              </span>
              <span className="text-[12px] font-semibold text-slate-800">{suggestion.service}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400" />Date
              </span>
              <span className="text-[12px] font-semibold text-slate-800">{selDateLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Clock className="w-3.5 h-3.5 text-slate-400" />Time
              </span>
              <span className="text-[16px] font-black text-indigo-700 leading-none">{selTime}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Clock className="w-3.5 h-3.5 text-slate-400" />Duration
              </span>
              <span className="text-[12px] font-semibold text-slate-800">{durLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Banknote className="w-3.5 h-3.5 text-slate-400" />Price
              </span>
              <span className="text-[12px] font-bold text-slate-800">{price}</span>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <span className="flex items-center gap-2 text-[12px] text-slate-500 shrink-0">
                <Info className="w-3.5 h-3.5 text-slate-400" />Status
              </span>
              {rotaUnconfirmed ? (
                <span className="text-[11px] font-bold text-amber-700">⚠ Rota Unconfirmed</span>
              ) : realCheck === null ? (
                <span className="text-[11px] font-bold text-slate-400">—</span>
              ) : realCheck.available ? (
                <span className="text-[11px] font-bold text-emerald-700">✓ Ready to Confirm</span>
              ) : (
                <span className="text-[11px] font-bold text-red-600">✗ Slot Unavailable</span>
              )}
            </div>
          </div>
        </div>


        {/* AI Availability Check panel */}
        {realCheck !== null && (
          <div className={`border-t ${realCheck.available ? "border-emerald-100 bg-emerald-50/50" : "border-red-100 bg-red-50/40"}`}>
            <div className="px-5 py-3.5">
              {/* Panel header */}
              <div className="flex items-center gap-2 mb-2.5">
                <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">AI Availability Check</p>
              </div>

              {/* Result line */}
              <div className="flex items-start gap-2 mb-2.5">
                {realCheck.available
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-px" />
                  : <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-px" />}
                <span className={`text-[13px] font-bold leading-snug ${realCheck.available ? "text-emerald-700" : "text-red-700"}`}>
                  {realCheck.available ? "Slot confirmed as available" : realCheck.reason}
                </span>
              </div>

              {/* Factor checklist */}
              <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
                <span className={`text-[11px] font-medium ${realCheck.checkedFactors.isWorkingDay ? "text-emerald-600" : "text-red-500"}`}>
                  {realCheck.checkedFactors.isWorkingDay ? "✓" : "✗"} Working day
                </span>
                <span className={`text-[11px] font-medium ${realCheck.checkedFactors.inWorkingHours ? "text-emerald-600" : realCheck.checkedFactors.isWorkingDay ? "text-red-500" : "text-slate-400"}`}>
                  {realCheck.checkedFactors.inWorkingHours ? "✓" : "✗"} Within hours
                </span>
                <span className={`text-[11px] font-medium ${!realCheck.checkedFactors.hasLunchConflict ? "text-emerald-600" : "text-red-500"}`}>
                  {!realCheck.checkedFactors.hasLunchConflict ? "✓" : "✗"} Lunch clear
                </span>
                <span className={`text-[11px] font-medium ${!realCheck.checkedFactors.hasAppointmentConflict ? "text-emerald-600" : "text-red-500"}`}>
                  {!realCheck.checkedFactors.hasAppointmentConflict ? "✓" : "✗"} No conflicts
                </span>
              </div>

              {/* Alternative booking cards */}
              {!realCheck.available && realCheck.alternatives.length > 0 && (
                <>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                    {realCheck.alternatives.length} nearest available slot{realCheck.alternatives.length !== 1 ? "s" : ""}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {realCheck.alternatives.map((alt, i) => {
                      const isSel = alt.time24 === selTime24 && alt.dateISO === selDateISO;
                      return (
                        <button
                          key={i}
                          onClick={() => pick(alt.time24, alt.dateISO, alt.dateLabel)}
                          className={[
                            "rounded-xl border-2 p-2.5 text-left transition-all duration-150",
                            isSel
                              ? "border-indigo-600 bg-indigo-600 shadow-md"
                              : "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50 hover:shadow-sm",
                          ].join(" ")}>
                          <p className={`text-[16px] font-black leading-none tabular-nums ${isSel ? "text-white" : "text-indigo-700"}`}>
                            {alt.display}
                          </p>
                          <p className={`text-[10px] mt-1 leading-snug ${isSel ? "text-indigo-200" : "text-slate-500"}`}>
                            {alt.dateLabel}
                          </p>
                          <span className={[
                            "inline-block mt-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none",
                            alt.isSameDay
                              ? (isSel ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700")
                              : (isSel ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"),
                          ].join(" ")}>
                            {alt.isSameDay ? "Same day" : "Next day"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2.5">Click a slot to select it, then confirm the booking.</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Schedule toggle */}
      <button
        onClick={() => setShowSchedule(v => !v)}
        className="w-full flex items-center justify-between px-5 py-2.5 bg-slate-50 border-b border-slate-100 hover:bg-slate-100 transition-colors text-left">
        <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
          {showSchedule ? "Hide schedule" : "Show schedule"}
        </span>
        {showSchedule ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
      </button>

      {showSchedule && (
        <div className="px-5 py-4 bg-white border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">{suggestion.timelineLabel}</p>
          <div className="flex gap-0.5 mb-2">
            {tl.map((s, i) => (
              <div key={i}
                title={minutesToDisplay(time24ToMinutes(s.time))}
                onClick={() => { if (s.status === "free" && s.displayStatus !== "selected" && s.displayStatus !== "selected-span") pick(s.time); }}
                className={`flex-1 h-8 rounded-sm transition-colors ${SLOT_COLORS[s.displayStatus]}`} />
            ))}
          </div>
          <div className="flex">
            {tl.filter((_, i) => i % 2 === 0).map((s, i) => (
              <div key={i} className="flex-1 text-[9px] text-slate-400 text-center">
                {s.label.endsWith(":30") ? "" : s.label}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 mt-2.5">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-emerald-200" /><span className="text-[10px] text-slate-500">Available</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-slate-300" /><span className="text-[10px] text-slate-500">Busy</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-indigo-600" /><span className="text-[10px] text-slate-500">Selected</span></div>
            <p className="text-[10px] text-slate-400 ml-auto">Click any green slot to change time</p>
          </div>
        </div>
      )}

      {/* Rota block warning */}
      {rotaUnconfirmed && (
        <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[12px] font-bold text-amber-800">Booking blocked — rota not confirmed</p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                The rota for this week hasn't been confirmed yet. Confirm the rota before booking to avoid
                committing to a slot that may not be available.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Action bar */}
      <div className="flex items-center gap-2.5 px-5 py-3.5 bg-slate-50">
        <Button
          size="sm"
          disabled={isBlocked}
          title={
            rotaUnconfirmed ? "Publish the rota before confirming this appointment"
            : isBlocked ? "Select an available slot to confirm"
            : undefined
          }
          className={[
            "h-9 text-[12px] gap-2 px-4 font-semibold transition-all",
            isBlocked
              ? "bg-slate-200 text-slate-400 border-slate-200 cursor-not-allowed"
              : "bg-indigo-600 hover:bg-indigo-700 shadow-sm hover:shadow-md",
          ].join(" ")}
          onClick={() => { if (!isBlocked) onConfirm(); }}
        >
          <CalendarCheck className="w-3.5 h-3.5" />
          {rotaUnconfirmed ? "Rota unconfirmed"
            : isBlocked ? "Slot unavailable"
            : "Confirm Booking"}
        </Button>
        <Button size="sm" variant="outline" className="h-9 text-[12px] gap-2 px-4 font-semibold"
          onClick={() => setShowSchedule(true)}>
          <RefreshCw className="w-3.5 h-3.5" /> Choose Another Time
        </Button>
        <div className="flex-1" />
        <Button size="sm" variant="outline"
          className="h-9 text-[12px] gap-2 px-4 font-semibold text-slate-600 hover:text-indigo-700 hover:border-indigo-300"
          onClick={onOpenCalendar}>
          <ExternalLink className="w-3.5 h-3.5" /> Open Calendar
        </Button>
      </div>
    </div>
  );
}

// ─── Pending Actions ──────────────────────────────────────────────────────────

function PendingActionsSection({ actions, onToggle }: { actions: PendingAction[]; onToggle: (id: string) => void }) {
  if (!actions.length) return null;
  const open = actions.filter((a) => !a.completed).length;
  return (
    <div className="border-b border-slate-100">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-1.5">
          <ListChecks className="w-3 h-3 text-slate-400" />
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Pending Actions</span>
        </div>
        {open > 0 && <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{open} open</span>}
      </div>
      <div className="px-4 pb-4 space-y-2">
        {actions.map((a) => (
          <button key={a.id} onClick={() => onToggle(a.id)} className="w-full flex items-start gap-2.5 text-left group">
            <div className="mt-0.5 shrink-0">
              {a.completed
                ? <CheckSquare className="w-4 h-4 text-emerald-500" />
                : <Square className={`w-4 h-4 ${a.priority==="high"?"text-red-400":"text-slate-400"} group-hover:text-indigo-500 transition-colors`} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-[12px] leading-snug ${a.completed?"line-through text-slate-400":a.priority==="high"?"text-red-700 font-semibold":"text-slate-700"}`}>{a.label}</p>
              {a.priority==="high"&&!a.completed&&<span className="text-[10px] font-bold text-red-500">High priority</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Collapsible section ──────────────────────────────────────────────────────

function Section({ title, children, defaultOpen = true, icon }: {
  title: string; children: React.ReactNode; defaultOpen?: boolean; icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-100 last:border-0">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50/80 transition-colors">
        <div className="flex items-center gap-1.5">
          {icon && <span className="text-slate-400">{icon}</span>}
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">{title}</span>
        </div>
        {open ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

// ─── Customer context panel ───────────────────────────────────────────────────

function CustomerContextPanel({ customerId, pendingActions, onTogglePending }: {
  customerId: number; pendingActions: PendingAction[]; onTogglePending: (id: string) => void;
}) {
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { records: timeOffRecords } = useTimeOff();
  const today = useMemo(() => new Date("2026-06-25"), []);
  const brain = useMemo(() => buildAiBrainContext(
    DEMO_CUSTOMERS, DEMO_CUSTOMER_APPOINTMENTS, DEMO_CUSTOMER_MESSAGES,
    staff.length > 0 ? staff : DEMO_STAFF, DEMO_SERVICES,
    timeOffRecords.length > 0 ? timeOffRecords : DEMO_TIME_OFF, rotas, today,
  ), [staff, timeOffRecords, rotas, today]);

  const customer = DEMO_CUSTOMERS.find((c) => c.id === customerId);
  const ck = brain.customers.find((c) => c.id === customerId);
  const prefs = BOOKING_PREFERENCES[customerId];
  if (!customer || !ck) return null;

  const tierCls: Record<string, string> = {
    Excellent: "bg-emerald-100 text-emerald-700", Good: "bg-blue-100 text-blue-700",
    Average: "bg-amber-100 text-amber-700", "At Risk": "bg-red-100 text-red-700",
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pt-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3 mb-3">
          <Avatar name={customer.name} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <p className="font-bold text-slate-900 text-[14px] leading-tight">{customer.name}</p>
              {customer.status === "vip" && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />}
            </div>
            <p className="text-[12px] text-slate-500 capitalize">{customer.status} customer</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-slate-600 mb-2.5">
          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />{customer.phone}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${tierCls[ck.healthTier] ?? "bg-slate-100 text-slate-600"}`}>{ck.healthTier} health</span>
          <span className="text-[11px] text-slate-400">Score: {ck.healthScore}/100</span>
        </div>
      </div>

      {(ck.patchTestStatus.toLowerCase().includes("required") || ck.depositRequired) && (
        <div className="px-4 py-3 border-b border-slate-100 space-y-2">
          {ck.patchTestStatus.toLowerCase().includes("required") && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
              <div><p className="text-[11px] font-bold text-red-700">Patch Test Required</p><p className="text-[11px] text-red-600 mt-0.5">{ck.patchTestStatus}</p></div>
            </div>
          )}
          {ck.depositRequired && (
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <p className="text-[11px] font-semibold text-amber-700">Deposit required on all bookings</p>
            </div>
          )}
        </div>
      )}

      <PendingActionsSection actions={pendingActions} onToggle={onTogglePending} />

      <Section title="Appointments" icon={<CalendarDays className="w-3 h-3" />}>
        {ck.nextAppointmentDate ? (
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 mb-3">
            <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wide mb-1">Next appointment</p>
            <p className="text-[13px] font-semibold text-indigo-900">{ck.nextAppointmentDate}</p>
            <p className="text-[12px] text-indigo-600 mt-0.5">{ck.nextAppointmentService} · {ck.nextAppointmentStaff}</p>
          </div>
        ) : <p className="text-[12px] text-slate-400 italic mb-3">No upcoming appointment</p>}
        <div className="space-y-2">
          {ck.lastVisitDate && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500">Last visit</span>
              <span className="font-medium text-slate-700">{ck.lastVisitDate}{ck.weeksSinceLastVisit!==null&&<span className={`ml-1 font-normal ${ck.weeksSinceLastVisit>=8?"text-amber-500":"text-slate-400"}`}>({ck.weeksSinceLastVisit}w ago)</span>}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-[12px]"><span className="text-slate-500">Total visits</span><span className="font-medium text-slate-700">{ck.totalVisits}</span></div>
        </div>
      </Section>

      <Section title="Preferences" icon={<Users className="w-3 h-3" />}>
        <div className="space-y-2.5">
          {ck.preferredStylist&&<div className="flex items-center justify-between text-[12px]"><span className="text-slate-500 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-slate-400" />Stylist</span><span className="font-semibold text-slate-800">{ck.preferredStylist}</span></div>}
          {ck.preferredService&&<div className="flex items-center justify-between text-[12px]"><span className="text-slate-500 flex items-center gap-1.5"><Scissors className="w-3.5 h-3.5 text-slate-400" />Service</span><span className="font-semibold text-slate-800">{ck.preferredService}</span></div>}
          {prefs?.preferredDays&&<div className="flex items-center justify-between text-[12px]"><span className="text-slate-500 flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-slate-400" />Day</span><span className="font-semibold text-slate-800">{prefs.preferredDays}</span></div>}
          {prefs?.preferredTime&&<div className="flex items-center justify-between text-[12px]"><span className="text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" />Time</span><span className="font-semibold text-slate-800 text-right max-w-[120px]">{prefs.preferredTime}</span></div>}
        </div>
      </Section>

      {ck.tags.length > 0 && (
        <Section title="Tags" icon={<Tag className="w-3 h-3" />} defaultOpen={false}>
          <div className="flex flex-wrap gap-1.5">{ck.tags.map((t) => <span key={t} className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">{t}</span>)}</div>
        </Section>
      )}

      {ck.aiMemory.length > 0 && (
        <Section title="AI Memory" icon={<Sparkles className="w-3 h-3 text-violet-400" />} defaultOpen={false}>
          <div className="space-y-2.5">
            {ck.aiMemory.slice(0,4).map((m,i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-base leading-none mt-0.5">{m.emoji}</span>
                <p className="flex-1 text-[12px] text-slate-700 leading-snug min-w-0">{m.fact}</p>
                <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${m.confidence>=80?"bg-emerald-100 text-emerald-700":m.confidence>=65?"bg-blue-100 text-blue-700":"bg-slate-100 text-slate-500"}`}>{m.confidence}%</span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MessagesPage() {
  const [, navigate]  = useLocation();
  const { addNotifications } = useNotifications();
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [selectedId,  setSelectedId]  = useState<string>(DEMO_CONVERSATIONS[0].id);
  const [replyText,   setReplyText]   = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus,setFilterStatus]= useState<MessageStatus|"all">("all");
  const [bookingConvId, setBookingConvId] = useState<string|null>(null);
  const [bookingStep,   setBookingStep]   = useState<number>(0);
  const [newEventIds,   setNewEventIds]   = useState<Set<string>>(new Set());
  const threadEndRef  = useRef<HTMLDivElement>(null);
  const selected = conversations.find((c) => c.id === selectedId)!;
  const { rotas: allRotas } = useRota();

  // Live rota check for the SmartActionsPanel booking date.
  // Treats any status other than "not_set" or "draft" as confirmed/published.
  const selectedRotaUnconfirmed = useMemo(() => {
    const dateISO = selected?.bookingSuggestion?.dateISO;
    if (!dateISO) return selected?.bookingSuggestion?.rotaUnconfirmed ?? false;
    const weekKey = getWeekKey(new Date(dateISO + "T12:00:00"));
    const matched = allRotas.find((r) => r.weekKey === weekKey);
    const isConfirmed = !!matched && matched.status !== "not_set" && matched.status !== "draft";
    return !isConfirmed;
  }, [selected?.bookingSuggestion?.dateISO, selected?.bookingSuggestion?.rotaUnconfirmed, allRotas]);

  useEffect(() => { threadEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selectedId, conversations]);

  // ── Helpers ───────────────────────────────────────────────────────────────

  function addTimelineEvent(convId: string, ev: TimelineEvent) {
    setConversations((prev) => prev.map((c) =>
      c.id !== convId ? c : { ...c, timeline: [...c.timeline, ev] },
    ));
  }

  function makeId() { return `live-${Date.now()}`; }

  // ── Actions ───────────────────────────────────────────────────────────────

  function approveDraft(convId: string) {
    const conv = conversations.find((c) => c.id === convId);
    const draft = conv?.messages.find((m) => m.role === "ai_draft" && !m.approved);
    setConversations((prev) => prev.map((conv) => {
      if (conv.id !== convId) return conv;
      return { ...conv,
        messages: conv.messages.map((m) => m.role==="ai_draft"&&!m.approved ? { ...m, approved:true, deliveryStatus:"delivered" as const, timestamp:new Date().toISOString() } : m),
        status: "ai_replied" as MessageStatus,
        updatedAt: new Date().toISOString(),
      };
    }));
    if (draft) {
      addTimelineEvent(convId, { id: makeId(), type: "ai_sent", timestamp: new Date().toISOString(), title: "AI Reply Sent", actor: "AI", body: draft.content.slice(0, 100) + (draft.content.length > 100 ? "…" : ""), details: [{ label: "Sent via", value: "AI Receptionist" }, { label: "Approved by", value: "Staff" }] });
    }
  }

  function sendCustomReply(convId: string) {
    if (!replyText.trim()) return;
    const text = replyText.trim();
    setConversations((prev) => prev.map((c) =>
      c.id !== convId ? c : { ...c, messages: [...c.messages, { id: makeId(), role:"owner" as const, content:text, timestamp:new Date().toISOString(), deliveryStatus:"delivered" as const }], status:"ai_replied" as MessageStatus, updatedAt:new Date().toISOString() },
    ));
    addTimelineEvent(convId, { id: makeId(), type:"staff_reply", timestamp:new Date().toISOString(), title:"Staff Reply Sent", actor:"Admin User", body:text.slice(0,100)+(text.length>100?"…":"") });
    setReplyText("");
  }

  function markNeedsHuman(convId: string) {
    setConversations((prev) => prev.map((c) =>
      c.id !== convId ? c : { ...c, status:"needs_human" as MessageStatus, updatedAt:new Date().toISOString() },
    ));
    addTimelineEvent(convId, { id:makeId(), type:"escalated_to_staff", timestamp:new Date().toISOString(), title:"Escalated to Staff", actor:"AI", body:"Conversation handed to a team member for review.", details:[{ label:"Reason", value:"Manual escalation by staff or AI confidence below threshold" }] });
  }

  const triggerBookingConfirmation = useCallback(async (convId: string) => {
    const conv = conversations.find((c) => c.id === convId);
    if (!conv?.bookingSuggestion) return;
    const bs = conv.bookingSuggestion;
    const events = buildBookingTimelineEvents({
      customerName:       conv.customerName,
      staffName:          bs.staffName,
      service:            bs.service,
      dateLabel:          bs.date,
      timeLabel:          bs.primaryTime,
      durationMinutes:    bs.duration,
      pricePence:         bs.pricePence,
      alternativesChecked: bs.alternatives.length,
    });

    setBookingConvId(convId);
    setBookingStep(0);
    setNewEventIds(new Set());

    // Inject each event sequentially with animated delays
    const delays = [0, 800, 600, 600, 600];
    let cumulative = 0;
    for (let i = 0; i < events.length; i++) {
      cumulative += delays[i];
      const ev = events[i];
      const step = i + 1;
      await new Promise<void>((resolve) => setTimeout(resolve, cumulative));
      setBookingStep(step);
      setNewEventIds((prev) => new Set([...prev, ev.id]));
      addTimelineEvent(convId, ev);
      cumulative = 0;
    }

    // Step 6 = all done; update status
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    setBookingStep(6);
    setConversations((prev) => prev.map((c) =>
      c.id !== convId ? c : {
        ...c,
        status: "booked" as MessageStatus,
        journeyStage: "booked" as JourneyStage,
        updatedAt: new Date().toISOString(),
      },
    ));

    // Fire staff notifications (owner + stylist)
    const notifs = buildBookingConfirmedNotifications({
      conversationId:  convId,
      appointmentId:   null,
      customerName:    conv.customerName,
      service:         bs.service,
      staffName:       bs.staffName,
      staffId:         bs.staffId ?? 0,
      dateLabel:       bs.date,
      timeLabel:       bs.primaryTime,
      durationMinutes: bs.duration,
      pricePence:      bs.pricePence,
      depositStatus:   "none",
      notes:           null,
    });
    addNotifications(notifs);

    // Clear booking state after a moment
    await new Promise<void>((resolve) => setTimeout(resolve, 1800));
    setBookingConvId(null);
    setBookingStep(0);
  }, [conversations, addTimelineEvent, addNotifications]);

  function claimConversation(convId: string) {
    setConversations((prev) => prev.map((c) => c.id!==convId ? c : { ...c, status:"ai_replied" as MessageStatus, updatedAt:new Date().toISOString() }));
  }

  function togglePendingAction(convId: string, actionId: string) {
    setConversations((prev) => prev.map((c) => c.id!==convId ? c : { ...c, pendingActions:c.pendingActions.map((a) => a.id===actionId?{ ...a, completed:!a.completed }:a) }));
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  const FILTER_TABS: { key: MessageStatus|"all"; label: string }[] = [
    { key:"all", label:"All" }, { key:"new", label:"New" },
    { key:"needs_human", label:"Needs Human" }, { key:"booking_requested", label:"Booking" },
  ];

  const filtered = conversations
    .filter((c) => (filterStatus==="all"||c.status===filterStatus) && (!searchQuery||c.customerName.toLowerCase().includes(searchQuery.toLowerCase())))
    .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));

  const counts = {
    new: conversations.filter((c) => c.status==="new").length,
    needs_human: conversations.filter((c) => c.status==="needs_human").length,
    booking_requested: conversations.filter((c) => c.status==="booking_requested").length,
  };

  const pendingDraft = selected?.messages.find((m) => m.role==="ai_draft"&&!m.approved);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="h-full flex overflow-hidden bg-white">

      {/* LEFT ── Conversation list */}
      <div className="w-[300px] shrink-0 flex flex-col border-r border-slate-200 bg-white">
        <div className="px-4 pt-4 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-slate-900">Conversations</h2>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{conversations.length}</span>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input type="text" placeholder="Search…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-700 placeholder:text-slate-400 transition" />
          </div>
        </div>

        <div className="flex gap-0.5 px-3 py-2 border-b border-slate-100 bg-slate-50/60 overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const count  = tab.key!=="all" ? counts[tab.key as keyof typeof counts] : undefined;
            const active = filterStatus === tab.key;
            return (
              <button key={tab.key} onClick={() => setFilterStatus(tab.key)}
                className={["px-2.5 py-1.5 text-[11px] font-semibold rounded-md shrink-0 transition-all",
                  active ? "bg-white text-indigo-700 shadow-sm border border-slate-200" : "text-slate-500 hover:text-slate-700 hover:bg-white/60"].join(" ")}>
                {tab.label}
                {count!==undefined&&count>0&&<span className="ml-1.5 bg-indigo-600 text-white text-[9px] font-bold w-4 h-4 inline-flex items-center justify-center rounded-full">{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-12 text-slate-400">
              <MessageSquare className="w-8 h-8 mb-2 opacity-30" /><p className="text-[13px]">No conversations</p>
            </div>
          ) : filtered.map((conv) => {
            const last = conv.messages[conv.messages.length - 1];
            const isDraft  = last?.role==="ai_draft"&&!last.approved;
            const preview  = (isDraft?"✦ AI Draft: ":"") + (last?.content.replace(/\n/g," ")??"").slice(0,52) + ((last?.content.length??0)>52?"…":"");
            const sel      = selectedId === conv.id;
            const openPend = conv.pendingActions.filter((a) => !a.completed).length;
            return (
              <button key={conv.id} onClick={() => setSelectedId(conv.id)}
                className={["w-full text-left px-4 py-4 transition-all border-b border-slate-100 focus:outline-none hover:bg-slate-50",
                  sel?"bg-indigo-50/70 border-l-[3px] border-l-indigo-600":"border-l-[3px] border-l-transparent"].join(" ")}>
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0 mt-0.5">
                    <Avatar name={conv.customerName} size="md" />
                    {(conv.status==="new"||conv.status==="needs_human")&&<span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 border-2 border-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className={`text-[13px] leading-tight truncate ${sel?"font-semibold text-indigo-900":"font-semibold text-slate-800"}`}>{conv.customerName}</p>
                      <span className="text-[11px] text-slate-400 shrink-0 mt-px">{relativeShort(conv.updatedAt)}</span>
                    </div>
                    <p className={`text-[12px] truncate mb-2 leading-snug ${isDraft?"text-violet-600 font-medium":"text-slate-500"}`}>{preview}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <StatusPill status={conv.status} />
                      {openPend>0&&<span className="text-[10px] font-semibold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">{openPend} action{openPend>1?"s":""}</span>}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* CENTRE ── Activity feed */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/60">
        {selected ? (
          <>
            {/* Header */}
            <div className="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-3">
                <Avatar name={selected.customerName} size="md" />
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-[15px] text-slate-900">{selected.customerName}</p>
                    <StatusPill status={selected.status} />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{selected.timeline.length} events · Last activity {relativeShort(selected.updatedAt)} ago</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selected.status==="booked"&&<div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg"><CheckCircle2 className="w-3.5 h-3.5" />Booked</div>}
                {selected.status==="needs_human"&&<Button size="sm" variant="outline" className="h-8 text-[12px] gap-1.5" onClick={() => claimConversation(selected.id)}><UserCheck className="w-3.5 h-3.5" />Claim Conversation</Button>}
                {selected.status!=="needs_human"&&selected.status!=="booked"&&(
                  <Button size="sm" variant="outline" className="h-8 text-[12px] gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50 hover:border-amber-400" onClick={() => markNeedsHuman(selected.id)}>
                    <AlertTriangle className="w-3.5 h-3.5" />Needs Human
                  </Button>
                )}
              </div>
            </div>

            {/* Journey strip */}
            <CustomerJourneyStrip stage={selected.journeyStage} />

            {/* Timeline feed + workspace cards */}
            <div className="flex-1 overflow-y-auto px-6 py-2">
              <div className="max-w-2xl mx-auto">
                {/* Activity feed */}
                <ConversationActivityFeed events={selected.timeline} newEventIds={newEventIds} />

                {/* Workspace: Smart Actions + AI Draft + Booking Suggestion */}
                {pendingDraft && (
                  <>
                    <div className="border-t border-slate-200 pt-4 mb-4">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Receptionist Workspace</p>
                    </div>
                    <SmartActionsPanel
                      intent={selected.intent}
                      rotaUnconfirmed={selectedRotaUnconfirmed}
                      onSetReply={setReplyText}
                      onNeedsHuman={() => markNeedsHuman(selected.id)}
                      onMarkBooked={() => triggerBookingConfirmation(selected.id)}
                    />
                    <AiDraftCard
                      message={pendingDraft}
                      onSend={() => approveDraft(selected.id)}
                      onEdit={(text) => setReplyText(text)}
                      onEscalate={() => markNeedsHuman(selected.id)}
                    />
                  </>
                )}

                {selected.bookingSuggestion && selected.status !== "booked" && (
                  <BookingSummaryCard
                    suggestion={selected.bookingSuggestion}
                    customerName={selected.customerName}
                    isConfirming={bookingConvId === selected.id && bookingStep > 0 && bookingStep < 6}
                    confirmStep={bookingConvId === selected.id ? bookingStep : 0}
                    onConfirm={() => triggerBookingConfirmation(selected.id)}
                    onOpenCalendar={() => navigate("/calendar")}
                  />
                )}

                <div ref={threadEndRef} />
              </div>
            </div>

            {/* Composer */}
            <div className="bg-white border-t border-slate-200 px-6 py-4">
              <div className="max-w-2xl mx-auto">
                {pendingDraft&&replyText&&(
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-[11px] text-slate-500">Editing AI draft — or</p>
                    <button className="text-[11px] text-indigo-600 font-semibold hover:underline" onClick={() => approveDraft(selected.id)}>approve original instead</button>
                  </div>
                )}
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-300 transition-all">
                  <Textarea
                    placeholder="Write a custom reply, or use the AI draft above…"
                    value={replyText} onChange={(e) => setReplyText(e.target.value)}
                    className="w-full resize-none text-[13px] min-h-[80px] max-h-[160px] border-0 rounded-none focus:ring-0 focus-visible:ring-0 shadow-none px-4 pt-3 pb-2 text-slate-800 placeholder:text-slate-400"
                    onKeyDown={(e) => { if (e.key==="Enter"&&(e.metaKey||e.ctrlKey)) { e.preventDefault(); sendCustomReply(selected.id); } }}
                  />
                  <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 bg-slate-50/50">
                    <p className="text-[11px] text-slate-400">⌘ + Enter to send</p>
                    <Button size="sm" className="h-8 text-[12px] gap-1.5 bg-indigo-600 hover:bg-indigo-700 px-4 shadow-sm disabled:opacity-40"
                      disabled={!replyText.trim()} onClick={() => sendCustomReply(selected.id)}>
                      <Send className="w-3.5 h-3.5" />Send Reply
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            <div className="text-center"><MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-20" /><p className="text-[14px]">Select a conversation to get started</p></div>
          </div>
        )}
      </div>

      {/* RIGHT ── Customer context */}
      <div className="w-[260px] shrink-0 border-l border-slate-200 flex flex-col bg-white">
        <div className="px-4 py-3.5 border-b border-slate-100">
          <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Customer Details</h3>
        </div>
        {selected ? (
          <CustomerContextPanel
            customerId={selected.customerId}
            pendingActions={selected.pendingActions}
            onTogglePending={(id) => togglePendingAction(selected.id, id)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-center text-slate-400">
            <p className="text-[13px]">Select a conversation to see customer details</p>
          </div>
        )}
      </div>
    </div>
  );
}
