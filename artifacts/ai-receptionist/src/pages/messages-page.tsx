import { useState, useRef, useEffect, useMemo } from "react";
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
} from "@/data/messages";
import {
  DEMO_CUSTOMERS,
  BOOKING_PREFERENCES,
  DEMO_CUSTOMER_APPOINTMENTS,
  DEMO_CUSTOMER_MESSAGES,
} from "@/data/customers";
import { DEMO_STAFF } from "@/data/staff";
import { DEMO_SERVICES } from "@/data/services";
import { DEMO_TIME_OFF } from "@/data/time-off";
import { buildAiBrainContext } from "@/lib/ai-brain";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useTimeOff } from "@/contexts/time-off-context";
import {
  Search, Sparkles, CheckCircle2, AlertTriangle, CalendarDays,
  UserCheck, Send, Pencil, Phone, Clock, Tag, Users, Scissors,
  Star, MessageSquare, ChevronDown, ChevronUp, UserX, ShieldAlert,
  Info, CalendarCheck, RefreshCw, ExternalLink, CheckSquare,
  Square, ChevronRight, Bell, Banknote, ListChecks, Lightbulb,
  HelpCircle, PlusCircle, ClipboardList, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  format, parseISO, differenceInMinutes, differenceInHours,
  isToday, isYesterday,
} from "date-fns";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(iso: string): string {
  const d = parseISO(iso);
  const now = new Date("2026-06-25T09:52:00Z");
  const mins = differenceInMinutes(now, d);
  const hrs = differenceInHours(now, d);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (hrs < 24 && isToday(d)) return `${hrs}h`;
  if (isYesterday(d)) return "Yesterday";
  return format(d, "d MMM");
}

function formatTime(iso: string): string {
  const d = parseISO(iso);
  const now = new Date("2026-06-25T09:52:00Z");
  const mins = differenceInMinutes(now, d);
  const hrs = differenceInHours(now, d);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (hrs < 24 && isToday(d)) return `${hrs}h ago`;
  if (isYesterday(d)) return `Yesterday at ${format(d, "h:mm a")}`;
  return format(d, "d MMM 'at' h:mm a");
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

function timeToMinutes(display: string): number {
  const lower = display.toLowerCase().trim();
  const isPm = lower.endsWith("pm");
  const timePart = lower.replace(/[ap]m$/, "").trim();
  const [hStr, mStr = "0"] = timePart.split(":");
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isPm && h !== 12) h += 12;
  if (!isPm && h === 12) h = 0;
  return h * 60 + m;
}

function time24ToMinutes(t24: string): number {
  const [h, m] = t24.split(":").map(Number);
  return h * 60 + m;
}

function minutesToDisplay(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h >= 12 ? "pm" : "am";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${m.toString().padStart(2, "0")}${period}`;
}

// ─── Confidence config ────────────────────────────────────────────────────────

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

function Avatar({ name, size = "md", color }: { name: string; size?: "sm" | "md" | "lg"; color?: string }) {
  const sz = size === "sm" ? "w-7 h-7 text-[10px]" : size === "lg" ? "w-11 h-11 text-sm" : "w-9 h-9 text-xs";
  return (
    <div className={`${sz} rounded-full flex items-center justify-center text-white font-bold shrink-0`}
      style={{ backgroundColor: color ?? avatarBg(name) }}>
      {initials(name)}
    </div>
  );
}

// ─── 1. Customer Journey Strip ────────────────────────────────────────────────

const JOURNEY_STAGES: { key: JourneyStage; label: string; icon: React.ReactNode }[] = [
  { key: "enquiry",      label: "Enquiry",       icon: <MessageSquare className="w-3 h-3" /> },
  { key: "booked",       label: "Booked",        icon: <CalendarCheck className="w-3 h-3" /> },
  { key: "confirmed",    label: "Confirmed",     icon: <CheckCircle2  className="w-3 h-3" /> },
  { key: "reminder_sent",label: "Reminder Sent", icon: <Bell          className="w-3 h-3" /> },
  { key: "checked_in",   label: "Checked In",    icon: <UserCheck     className="w-3 h-3" /> },
  { key: "completed",    label: "Completed",     icon: <Star          className="w-3 h-3" /> },
];

function CustomerJourneyStrip({ stage }: { stage: JourneyStage }) {
  const currentIdx = JOURNEY_STAGES.findIndex((s) => s.key === stage);
  return (
    <div className="px-6 py-3 bg-white border-b border-slate-100">
      <div className="flex items-center gap-0">
        {JOURNEY_STAGES.map((s, i) => {
          const isPast    = i < currentIdx;
          const isCurrent = i === currentIdx;
          const isFuture  = i > currentIdx;
          const isLast    = i === JOURNEY_STAGES.length - 1;
          return (
            <div key={s.key} className="flex items-center flex-1 min-w-0">
              {/* Stage node */}
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div className={[
                  "w-7 h-7 rounded-full flex items-center justify-center transition-all",
                  isCurrent ? "bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200" : "",
                  isPast    ? "bg-emerald-500 text-white" : "",
                  isFuture  ? "bg-slate-100 text-slate-400" : "",
                ].join(" ")}>
                  {s.icon}
                </div>
                <span className={[
                  "text-[9px] font-semibold text-center leading-tight whitespace-nowrap",
                  isCurrent ? "text-indigo-700" : isPast ? "text-emerald-600" : "text-slate-400",
                ].join(" ")}>
                  {s.label}
                </span>
              </div>
              {/* Connector */}
              {!isLast && (
                <div className={[
                  "flex-1 h-0.5 mx-1 mb-3",
                  i < currentIdx ? "bg-emerald-400" : "bg-slate-200",
                ].join(" ")} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── 2. Smart Actions Panel ───────────────────────────────────────────────────

interface SmartActionDef {
  label: string;
  icon: React.ReactNode;
  primary?: boolean;
  text?: string; // pre-filled reply text
  handler?: "needs_human" | "mark_resolved" | "booked";
}

const SMART_ACTIONS: Record<ConversationIntent, SmartActionDef[]> = {
  appointment_request: [
    { label: "Book Appointment",        icon: <CalendarCheck className="w-3.5 h-3.5" />, primary: true, handler: "booked" },
    { label: "Suggest Alternative",     icon: <RefreshCw     className="w-3.5 h-3.5" />, text: "Hi! I've had a look and I'd like to suggest a couple of alternative times for you — would any of the following work?" },
    { label: "Ask for Deposit",         icon: <Banknote      className="w-3.5 h-3.5" />, text: "To secure your appointment we'd need a small deposit — I can send you a payment link, shall I do that now?" },
    { label: "Escalate to Staff",       icon: <UserX         className="w-3.5 h-3.5" />, handler: "needs_human" },
  ],
  reschedule: [
    { label: "Offer New Date",          icon: <CalendarDays  className="w-3.5 h-3.5" />, primary: true, text: "Hi! Happy to help you find a new slot. Here are some options that work with your usual stylist — let me know which suits you best." },
    { label: "Check Rota",              icon: <ClipboardList className="w-3.5 h-3.5" />, handler: "needs_human" },
    { label: "Add to Waiting List",     icon: <PlusCircle    className="w-3.5 h-3.5" />, text: "I've added you to our waiting list for your preferred slot and will be in touch as soon as something becomes available!" },
    { label: "Escalate to Staff",       icon: <UserX         className="w-3.5 h-3.5" />, handler: "needs_human" },
  ],
  cancellation: [
    { label: "Offer New Date",          icon: <CalendarDays  className="w-3.5 h-3.5" />, primary: true, text: "So sorry to hear that — life happens! Would you like me to look at some alternative dates so we can rebook you in?" },
    { label: "Add to Waiting List",     icon: <PlusCircle    className="w-3.5 h-3.5" />, text: "I've noted your cancellation and added you to our waiting list — we'll be in touch when a slot opens up." },
    { label: "Waive Cancellation Fee",  icon: <CheckCircle2  className="w-3.5 h-3.5" />, text: "Not to worry — on this occasion we're happy to waive the short-notice fee. We hope to see you again soon!" },
    { label: "Escalate to Staff",       icon: <UserX         className="w-3.5 h-3.5" />, handler: "needs_human" },
  ],
  price_enquiry: [
    { label: "Send Price List",         icon: <ClipboardList className="w-3.5 h-3.5" />, primary: true, text: "Here's a quick overview of our most popular services:\n\nCut & Blow Dry — £40 (60 min)\nDry Cut — £25 (30 min)\nBalayage — £120 (3 hrs)\nColour Consultation — free\n\nAll colour services require a patch test. Would you like to book in?" },
    { label: "Recommend Service",       icon: <Lightbulb     className="w-3.5 h-3.5" />, text: "Based on what you've described, I think you'd love our balayage service with Samantha — it's perfect for a natural, sun-kissed look. Shall I tell you more?" },
    { label: "Ask Follow-up Question",  icon: <HelpCircle    className="w-3.5 h-3.5" />, text: "Thanks for getting in touch! To help me point you in the right direction — are you looking for something low-maintenance, or would you like a bigger change?" },
  ],
  new_customer: [
    { label: "Book Consultation",       icon: <CalendarCheck className="w-3.5 h-3.5" />, primary: true, text: "Welcome! The best place to start is a free consultation with Samantha so she can understand your hair and recommend the perfect treatment. Shall I book that in for you?" },
    { label: "Request Patch Test",      icon: <AlertTriangle className="w-3.5 h-3.5" />, text: "Before any colour service we'll need to do a quick patch test — it's free and only takes a few minutes. Can you come in 48+ hours before your appointment?" },
    { label: "Send Welcome Info",       icon: <Send          className="w-3.5 h-3.5" />, text: "Welcome to the salon! Here's a quick overview of how we work, what to expect at your first visit, and our service menu. Feel free to ask any questions!" },
    { label: "Escalate to Staff",       icon: <UserX         className="w-3.5 h-3.5" />, handler: "needs_human" },
  ],
  general_question: [
    { label: "Send Reply",              icon: <Send          className="w-3.5 h-3.5" />, primary: true, text: "Hi! Happy to help — " },
    { label: "Ask Follow-up",          icon: <HelpCircle    className="w-3.5 h-3.5" />, text: "Thanks for getting in touch! Could you give me a little more detail so I can help you properly?" },
    { label: "Mark Resolved",           icon: <CheckCircle2  className="w-3.5 h-3.5" />, handler: "mark_resolved" },
    { label: "Escalate",               icon: <UserX         className="w-3.5 h-3.5" />, handler: "needs_human" },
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

function SmartActionsPanel({
  intent,
  onSetReply,
  onNeedsHuman,
  onMarkBooked,
}: {
  intent: ConversationIntent;
  onSetReply: (text: string) => void;
  onNeedsHuman: () => void;
  onMarkBooked: () => void;
}) {
  const actions = SMART_ACTIONS[intent];
  const intentCfg = INTENT_LABELS[intent];

  function handleAction(action: SmartActionDef) {
    if (action.handler === "needs_human") { onNeedsHuman(); return; }
    if (action.handler === "booked")      { onMarkBooked(); return; }
    if (action.handler === "mark_resolved") { /* could mark as resolved */ return; }
    if (action.text) { onSetReply(action.text); return; }
  }

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm mb-4">
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-700 to-slate-800">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[12px] font-bold text-white">Smart Actions</span>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intentCfg.color}`}>
          {intentCfg.label}
        </span>
      </div>
      <div className="px-4 py-3 bg-white flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={() => handleAction(action)}
            className={[
              "inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-2 rounded-lg border transition-all",
              action.primary
                ? "bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50",
            ].join(" ")}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── 3. AI Draft Card (with collapsible reasoning steps) ─────────────────────

function AiDraftCard({
  message, onSend, onEdit, onEscalate,
}: {
  message: ConversationMessage;
  onSend: () => void;
  onEdit: (text: string) => void;
  onEscalate: () => void;
}) {
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const score  = message.confidence ?? 75;
  const cfg    = confidenceConfig(score);
  const isLow  = cfg.tier === "low";
  const steps  = message.reasoningSteps ?? [];

  return (
    <div className={`rounded-xl border border-slate-200 border-l-4 ${cfg.borderClass} overflow-hidden shadow-sm mb-4`}>
      {/* Human review banner */}
      {isLow && (
        <div className="flex items-center gap-2.5 px-5 py-2.5 bg-red-600 text-white">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <p className="text-[12px] font-semibold">Human Review Recommended — confidence below 70%, please review carefully before sending.</p>
        </div>
      )}

      {/* Header: title + confidence score */}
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
            {/* Summary reasoning sentence */}
            <div className="flex items-start gap-2 ml-8">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <p className="text-[12px] text-slate-600 leading-snug italic">
                {message.reasoning ?? "AI-generated reply based on the customer's message and booking history."}
              </p>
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

      {/* Draft text */}
      <div className="bg-white px-5 py-4">
        <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{message.content}</p>
      </div>

      {/* ── 4. Collapsible AI Reasoning ───────────────────────────────────── */}
      {steps.length > 0 && (
        <div className="border-t border-slate-100">
          <button
            onClick={() => setReasoningOpen((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[12px] font-bold text-slate-700">Why did AI choose this reply?</span>
            </div>
            {reasoningOpen
              ? <ChevronUp   className="w-4 h-4 text-slate-400" />
              : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {reasoningOpen && (
            <div className="px-5 pb-4 bg-amber-50/60 border-t border-amber-100">
              <ol className="mt-3 space-y-2.5">
                {steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-amber-200 text-amber-800 text-[10px] font-black flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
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

      {/* Action bar */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2.5">
        <Button size="sm"
          className={`h-9 text-[12px] gap-2 px-4 font-semibold ${isLow ? "bg-slate-200 text-slate-600 hover:bg-slate-300" : "bg-emerald-600 hover:bg-emerald-700 shadow-sm"}`}
          onClick={onSend}>
          <CheckCircle2 className="w-3.5 h-3.5" /> Send Reply
        </Button>
        <Button size="sm" variant="outline" className="h-9 text-[12px] gap-2 px-4 font-semibold"
          onClick={() => onEdit(message.content)}>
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

// ─── Booking Suggestion Card ──────────────────────────────────────────────────

type SlotDisplay = "free" | "busy" | "selected" | "selected-span";

function computeTimeline(
  slots: TimelineSlot[],
  selectedTime24: string,
  duration: number,
): (TimelineSlot & { displayStatus: SlotDisplay })[] {
  const selMin = time24ToMinutes(selectedTime24);
  const endMin = selMin + duration;
  return slots.map((s) => {
    const slotMin = time24ToMinutes(s.time);
    if (s.status === "busy") return { ...s, displayStatus: "busy" as const };
    if (slotMin === selMin)  return { ...s, displayStatus: "selected" as const };
    if (slotMin > selMin && slotMin < endMin) return { ...s, displayStatus: "selected-span" as const };
    return { ...s, displayStatus: "free" as const };
  });
}

const SLOT_COLORS: Record<SlotDisplay, string> = {
  free:            "bg-emerald-200 hover:bg-emerald-300 cursor-pointer",
  busy:            "bg-slate-300 cursor-default",
  selected:        "bg-indigo-600",
  "selected-span": "bg-indigo-400",
};

const BOOKING_TYPE_LABELS = {
  booking:   { label: "Booking Request",     bg: "bg-indigo-100", text: "text-indigo-700" },
  reschedule:{ label: "Reschedule Request",  bg: "bg-violet-100", text: "text-violet-700" },
  rebook:    { label: "Rebook After Cancel", bg: "bg-amber-100",  text: "text-amber-700"  },
} as const;

function BookingSuggestionCard({
  suggestion, onBooked, onOpenCalendar,
}: {
  suggestion: BookingSuggestion;
  onBooked: () => void;
  onOpenCalendar: () => void;
}) {
  const [selectedTime,   setSelectedTime]   = useState(suggestion.primaryTime);
  const [selectedTime24, setSelectedTime24] = useState(suggestion.primaryTime24);
  const [showSlotPicker, setShowSlotPicker] = useState(false);
  const [booked,         setBooked]         = useState(false);

  const displayTimeline = useMemo(
    () => computeTimeline(suggestion.timeline, selectedTime24, suggestion.duration),
    [suggestion.timeline, selectedTime24, suggestion.duration],
  );

  const freeSlots = displayTimeline.filter((s) => s.status === "free");
  const typeCfg   = BOOKING_TYPE_LABELS[suggestion.type];
  const price     = `£${(suggestion.pricePence / 100).toFixed(0)}`;
  const durLabel  = suggestion.duration >= 60
    ? `${Math.floor(suggestion.duration / 60)}h${suggestion.duration % 60 > 0 ? ` ${suggestion.duration % 60}m` : ""}`
    : `${suggestion.duration} min`;

  function selectSlot(time24: string) {
    setSelectedTime24(time24);
    setSelectedTime(minutesToDisplay(time24ToMinutes(time24)));
    setShowSlotPicker(false);
  }

  if (booked) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 overflow-hidden shadow-sm mb-6">
        <div className="flex items-center gap-2 px-5 py-3 bg-emerald-600">
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <p className="text-[13px] font-bold text-white">Appointment Booked</p>
        </div>
        <div className="px-5 py-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ backgroundColor: suggestion.staffColor }}>
            {initials(suggestion.staffName)}
          </div>
          <div>
            <p className="font-bold text-slate-900 text-[15px]">{suggestion.staffName}</p>
            <p className="text-[13px] text-slate-600">{suggestion.service}</p>
            <p className="text-[13px] font-semibold text-emerald-700 mt-1">
              {suggestion.date} · {selectedTime} · {durLabel} · {price}
            </p>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-500 ml-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm mb-6">
      <div className="flex items-center justify-between px-5 py-3 bg-slate-800">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-[13px] font-bold text-white">AI Booking Suggestion</span>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${typeCfg.bg} ${typeCfg.text}`}>
          {typeCfg.label}
        </span>
      </div>

      {suggestion.rotaUnconfirmed && (
        <div className="flex items-center gap-2 px-5 py-2.5 bg-amber-50 border-b border-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <p className="text-[12px] font-semibold text-amber-800">July rota not yet confirmed — slot is provisional until the rota is published.</p>
        </div>
      )}

      <div className="px-5 py-4 bg-white border-b border-slate-100">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-sm"
              style={{ backgroundColor: suggestion.staffColor }}>
              {initials(suggestion.staffName)}
            </div>
            <span className="text-[11px] font-bold text-slate-700">{suggestion.staffName}</span>
          </div>
          <div className="w-px h-16 bg-slate-100 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-bold text-slate-900 mb-1">{suggestion.service}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-600">
              <span className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-slate-400" />{suggestion.date}</span>
              <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" />{durLabel}</span>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[28px] font-black text-indigo-700 leading-none">{selectedTime}</div>
            <div className="text-[13px] font-semibold text-slate-500 mt-0.5">{price}</div>
          </div>
        </div>
      </div>

      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2.5">Available alternatives</p>
        <div className="flex flex-wrap gap-2">
          {suggestion.alternatives.map((alt) => (
            <button key={alt.label}
              onClick={() => { if (alt.sameDay) selectSlot(alt.time24); else setSelectedTime(alt.label); }}
              className={[
                "px-3 py-1.5 text-[12px] font-semibold rounded-lg border transition-all",
                selectedTime === alt.label ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:border-indigo-400 hover:text-indigo-700",
              ].join(" ")}>
              {alt.label}
            </button>
          ))}
        </div>
      </div>

      {showSlotPicker && (
        <div className="px-5 py-3.5 bg-indigo-50 border-b border-indigo-100">
          <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-widest mb-2.5">All available times — {suggestion.date}</p>
          <div className="flex flex-wrap gap-2">
            {freeSlots.map((s) => {
              const tDisplay = minutesToDisplay(time24ToMinutes(s.time));
              return (
                <button key={s.time} onClick={() => selectSlot(s.time)}
                  className={[
                    "px-3 py-1.5 text-[12px] font-semibold rounded-lg border transition-all",
                    s.time === selectedTime24 ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-100",
                  ].join(" ")}>
                  {tDisplay}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-5 py-4 bg-white border-b border-slate-100">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">{suggestion.timelineLabel}</p>
        <div className="flex gap-0.5 mb-2">
          {displayTimeline.map((s, i) => (
            <div key={i} title={minutesToDisplay(time24ToMinutes(s.time))}
              onClick={() => { if (s.status === "free" && s.displayStatus !== "selected" && s.displayStatus !== "selected-span") selectSlot(s.time); }}
              className={`flex-1 h-8 rounded-sm transition-colors ${SLOT_COLORS[s.displayStatus]}`} />
          ))}
        </div>
        <div className="flex">
          {displayTimeline.filter((_, i) => i % 2 === 0).map((s, i) => (
            <div key={i} className="flex-1 text-[9px] text-slate-400 text-center">{s.label.endsWith(":30") ? "" : s.label}</div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-2.5">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-emerald-200" /><span className="text-[10px] text-slate-500">Available</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-slate-300" /><span className="text-[10px] text-slate-500">Busy</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-indigo-600" /><span className="text-[10px] text-slate-500">Selected</span></div>
          <p className="text-[10px] text-slate-400 ml-auto">Click any green slot to select it</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 px-5 py-3.5 bg-slate-50">
        <Button size="sm" className="h-9 text-[12px] gap-2 px-4 font-semibold bg-indigo-600 hover:bg-indigo-700 shadow-sm"
          onClick={() => { setBooked(true); onBooked(); }}>
          <CalendarCheck className="w-3.5 h-3.5" /> Book Appointment
        </Button>
        <Button size="sm" variant="outline" className="h-9 text-[12px] gap-2 px-4 font-semibold"
          onClick={() => setShowSlotPicker((v) => !v)}>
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

// ─── Standard message bubble ──────────────────────────────────────────────────

function MessageBubble({ message, customerName }: { message: ConversationMessage; customerName: string }) {
  const isOutbound = message.role === "owner" || (message.role === "ai_draft" && message.approved);
  const status = message.deliveryStatus ?? "delivered";

  const DeliveryIcon = () => {
    if (status === "read")      return <CheckCircle2 className="w-3 h-3 text-indigo-300" />;
    if (status === "delivered") return <CheckCircle2 className="w-3 h-3 text-slate-300" />;
    return <Clock className="w-3 h-3 text-slate-300" />;
  };

  if (isOutbound) {
    return (
      <div className="flex flex-col items-end mb-5">
        {message.role === "ai_draft" && message.approved && (
          <p className="text-[11px] text-violet-500 font-medium mb-1.5 flex items-center gap-1 pr-1">
            <Sparkles className="w-3 h-3" /> Sent via AI
          </p>
        )}
        <div className="max-w-[78%]">
          <div className="bg-indigo-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm text-[13px] leading-relaxed whitespace-pre-wrap shadow-sm">
            {message.content}
          </div>
          <div className="flex items-center justify-end gap-1 mt-1.5">
            <p className="text-[11px] text-slate-400">{formatTime(message.timestamp)}</p>
            <DeliveryIcon />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 mb-4">
      <Avatar name={customerName} size="sm" />
      <div className="max-w-[78%]">
        <p className="text-[11px] font-semibold text-slate-500 mb-1.5 ml-0.5">{customerName}</p>
        <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm text-[13px] leading-relaxed text-slate-800 whitespace-pre-wrap shadow-sm">
          {message.content}
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5">{formatTime(message.timestamp)}</p>
      </div>
    </div>
  );
}

// ─── 5. Pending Actions Section ───────────────────────────────────────────────

function PendingActionsSection({
  actions,
  onToggle,
}: {
  actions: PendingAction[];
  onToggle: (id: string) => void;
}) {
  if (actions.length === 0) return null;
  const incomplete = actions.filter((a) => !a.completed).length;

  return (
    <div className="border-b border-slate-100">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-1.5">
          <ListChecks className="w-3 h-3 text-slate-400" />
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Pending Actions</span>
        </div>
        {incomplete > 0 && (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{incomplete} open</span>
        )}
      </div>
      <div className="px-4 pb-4 space-y-2">
        {actions.map((action) => (
          <button key={action.id} onClick={() => onToggle(action.id)}
            className="w-full flex items-start gap-2.5 text-left group">
            <div className="mt-0.5 shrink-0">
              {action.completed
                ? <CheckSquare className="w-4 h-4 text-emerald-500" />
                : <Square className={`w-4 h-4 ${action.priority === "high" ? "text-red-400" : "text-slate-400"} group-hover:text-indigo-500 transition-colors`} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-[12px] leading-snug ${action.completed ? "line-through text-slate-400" : action.priority === "high" ? "text-red-700 font-semibold" : "text-slate-700"}`}>
                {action.label}
              </p>
              {action.priority === "high" && !action.completed && (
                <span className="text-[10px] font-bold text-red-500">High priority</span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Collapsible section (right panel) ───────────────────────────────────────

function Section({ title, children, defaultOpen = true, icon }: {
  title: string; children: React.ReactNode; defaultOpen?: boolean; icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-100 last:border-0">
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50/80 transition-colors">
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

function CustomerContextPanel({
  customerId,
  pendingActions,
  onTogglePending,
}: {
  customerId: number;
  pendingActions: PendingAction[];
  onTogglePending: (id: string) => void;
}) {
  const { staff }                  = useStaff();
  const { rotas }                  = useRota();
  const { records: timeOffRecords }= useTimeOff();
  const today = useMemo(() => new Date("2026-06-25"), []);

  const brain = useMemo(() => buildAiBrainContext(
    DEMO_CUSTOMERS, DEMO_CUSTOMER_APPOINTMENTS, DEMO_CUSTOMER_MESSAGES,
    staff.length > 0 ? staff : DEMO_STAFF, DEMO_SERVICES,
    timeOffRecords.length > 0 ? timeOffRecords : DEMO_TIME_OFF, rotas, today,
  ), [staff, timeOffRecords, rotas, today]);

  const customer = DEMO_CUSTOMERS.find((c) => c.id === customerId);
  const ck       = brain.customers.find((c) => c.id === customerId);
  const prefs    = BOOKING_PREFERENCES[customerId];
  if (!customer || !ck) return null;

  const tierClasses: Record<string, string> = {
    Excellent: "bg-emerald-100 text-emerald-700",
    Good:      "bg-blue-100 text-blue-700",
    Average:   "bg-amber-100 text-amber-700",
    "At Risk": "bg-red-100 text-red-700",
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Customer header */}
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
          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {customer.phone}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${tierClasses[ck.healthTier] ?? "bg-slate-100 text-slate-600"}`}>{ck.healthTier} health</span>
          <span className="text-[11px] text-slate-400">Score: {ck.healthScore}/100</span>
        </div>
      </div>

      {/* Warnings */}
      {(ck.patchTestStatus.toLowerCase().includes("required") || ck.depositRequired) && (
        <div className="px-4 py-3 border-b border-slate-100 space-y-2">
          {ck.patchTestStatus.toLowerCase().includes("required") && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold text-red-700">Patch Test Required</p>
                <p className="text-[11px] text-red-600 mt-0.5">{ck.patchTestStatus}</p>
              </div>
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

      {/* ── Pending Actions ── */}
      <PendingActionsSection actions={pendingActions} onToggle={onTogglePending} />

      {/* Appointments */}
      <Section title="Appointments" icon={<CalendarDays className="w-3 h-3" />}>
        {ck.nextAppointmentDate ? (
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 mb-3">
            <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wide mb-1">Next appointment</p>
            <p className="text-[13px] font-semibold text-indigo-900">{ck.nextAppointmentDate}</p>
            <p className="text-[12px] text-indigo-600 mt-0.5">{ck.nextAppointmentService} · {ck.nextAppointmentStaff}</p>
          </div>
        ) : (
          <p className="text-[12px] text-slate-400 italic mb-3">No upcoming appointment</p>
        )}
        <div className="space-y-2">
          {ck.lastVisitDate && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500">Last visit</span>
              <span className="font-medium text-slate-700">
                {ck.lastVisitDate}
                {ck.weeksSinceLastVisit !== null && (
                  <span className={`ml-1 font-normal ${ck.weeksSinceLastVisit >= 8 ? "text-amber-500" : "text-slate-400"}`}>
                    ({ck.weeksSinceLastVisit}w ago)
                  </span>
                )}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-slate-500">Total visits</span>
            <span className="font-medium text-slate-700">{ck.totalVisits}</span>
          </div>
        </div>
      </Section>

      {/* Preferences */}
      <Section title="Preferences" icon={<Users className="w-3 h-3" />}>
        <div className="space-y-2.5">
          {ck.preferredStylist && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-slate-400" />Stylist</span>
              <span className="font-semibold text-slate-800">{ck.preferredStylist}</span>
            </div>
          )}
          {ck.preferredService && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5"><Scissors className="w-3.5 h-3.5 text-slate-400" />Service</span>
              <span className="font-semibold text-slate-800">{ck.preferredService}</span>
            </div>
          )}
          {prefs?.preferredDays && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-slate-400" />Day</span>
              <span className="font-semibold text-slate-800">{prefs.preferredDays}</span>
            </div>
          )}
          {prefs?.preferredTime && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" />Time</span>
              <span className="font-semibold text-slate-800 text-right max-w-[120px]">{prefs.preferredTime}</span>
            </div>
          )}
        </div>
      </Section>

      {/* Tags */}
      {ck.tags.length > 0 && (
        <Section title="Tags" icon={<Tag className="w-3 h-3" />} defaultOpen={false}>
          <div className="flex flex-wrap gap-1.5">
            {ck.tags.map((tag) => (
              <span key={tag} className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">{tag}</span>
            ))}
          </div>
        </Section>
      )}

      {/* AI Memory */}
      {ck.aiMemory.length > 0 && (
        <Section title="AI Memory" icon={<Sparkles className="w-3 h-3 text-violet-400" />} defaultOpen={false}>
          <div className="space-y-2.5">
            {ck.aiMemory.slice(0, 4).map((m, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-base leading-none mt-0.5">{m.emoji}</span>
                <p className="flex-1 text-[12px] text-slate-700 leading-snug min-w-0">{m.fact}</p>
                <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${m.confidence >= 80 ? "bg-emerald-100 text-emerald-700" : m.confidence >= 65 ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                  {m.confidence}%
                </span>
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
  const [, navigate] = useLocation();
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [selectedId, setSelectedId]       = useState<string>(DEMO_CONVERSATIONS[0].id);
  const [replyText,  setReplyText]        = useState("");
  const [searchQuery, setSearchQuery]     = useState("");
  const [filterStatus, setFilterStatus]   = useState<MessageStatus | "all">("all");
  const threadEndRef = useRef<HTMLDivElement>(null);

  const selected = conversations.find((c) => c.id === selectedId)!;

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, conversations]);

  // ── Actions ───────────────────────────────────────────────────────────────

  function approveDraft(convId: string) {
    setConversations((prev) => prev.map((conv) => {
      if (conv.id !== convId) return conv;
      const newMsgs = conv.messages.map((m) =>
        m.role === "ai_draft" && !m.approved ? { ...m, approved: true, deliveryStatus: "delivered" as const, timestamp: new Date().toISOString() } : m,
      );
      return { ...conv, messages: newMsgs, status: "ai_replied" as MessageStatus, updatedAt: new Date().toISOString() };
    }));
  }

  function sendCustomReply(convId: string) {
    if (!replyText.trim()) return;
    const newMsg: ConversationMessage = {
      id: `msg-${Date.now()}`, role: "owner",
      content: replyText.trim(), timestamp: new Date().toISOString(), deliveryStatus: "delivered",
    };
    setConversations((prev) => prev.map((conv) =>
      conv.id !== convId ? conv : {
        ...conv, messages: [...conv.messages, newMsg],
        status: "ai_replied" as MessageStatus, updatedAt: new Date().toISOString(),
      },
    ));
    setReplyText("");
  }

  function markNeedsHuman(convId: string) {
    setConversations((prev) => prev.map((conv) =>
      conv.id !== convId ? conv : { ...conv, status: "needs_human" as MessageStatus, updatedAt: new Date().toISOString() },
    ));
  }

  function markBooked(convId: string) {
    setConversations((prev) => prev.map((conv) =>
      conv.id !== convId ? conv : {
        ...conv,
        status: "booked" as MessageStatus,
        journeyStage: "booked" as JourneyStage,
        updatedAt: new Date().toISOString(),
      },
    ));
  }

  function claimConversation(convId: string) {
    setConversations((prev) => prev.map((c) =>
      c.id !== convId ? c : { ...c, status: "ai_replied" as MessageStatus, updatedAt: new Date().toISOString() },
    ));
  }

  function togglePendingAction(convId: string, actionId: string) {
    setConversations((prev) => prev.map((conv) => {
      if (conv.id !== convId) return conv;
      return {
        ...conv,
        pendingActions: conv.pendingActions.map((a) =>
          a.id === actionId ? { ...a, completed: !a.completed } : a,
        ),
      };
    }));
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  const FILTER_TABS: { key: MessageStatus | "all"; label: string }[] = [
    { key: "all",              label: "All"          },
    { key: "new",              label: "New"          },
    { key: "needs_human",      label: "Needs Human"  },
    { key: "booking_requested",label: "Booking"      },
  ];

  const filteredConversations = conversations
    .filter((c) => {
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (searchQuery && !c.customerName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const statusCounts = {
    new:               conversations.filter((c) => c.status === "new").length,
    needs_human:       conversations.filter((c) => c.status === "needs_human").length,
    booking_requested: conversations.filter((c) => c.status === "booking_requested").length,
  };

  const pendingDraft = selected?.messages.find((m) => m.role === "ai_draft" && !m.approved);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="h-full flex overflow-hidden bg-white">

      {/* ═══ LEFT — Conversation list ══════════════════════════════════════════ */}
      <div className="w-[300px] shrink-0 flex flex-col border-r border-slate-200 bg-white">
        <div className="px-4 pt-4 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-slate-900">Conversations</h2>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{conversations.length}</span>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input type="text" placeholder="Search…" value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-700 placeholder:text-slate-400 transition" />
          </div>
        </div>

        <div className="flex gap-0.5 px-3 py-2 border-b border-slate-100 bg-slate-50/60 overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const count  = tab.key !== "all" ? statusCounts[tab.key as keyof typeof statusCounts] : undefined;
            const active = filterStatus === tab.key;
            return (
              <button key={tab.key} onClick={() => setFilterStatus(tab.key)}
                className={["px-2.5 py-1.5 text-[11px] font-semibold rounded-md shrink-0 transition-all",
                  active ? "bg-white text-indigo-700 shadow-sm border border-slate-200" : "text-slate-500 hover:text-slate-700 hover:bg-white/60"].join(" ")}>
                {tab.label}
                {count !== undefined && count > 0 && (
                  <span className="ml-1.5 bg-indigo-600 text-white text-[9px] font-bold w-4 h-4 inline-flex items-center justify-center rounded-full">{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-12 text-slate-400">
              <MessageSquare className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-[13px]">No conversations</p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const last = conv.messages[conv.messages.length - 1];
              const isAiDraftPending = last?.role === "ai_draft" && !last.approved;
              const rawPreview = last?.content.replace(/\n/g, " ") ?? "";
              const preview = (isAiDraftPending ? "✦ AI Draft: " : "") + rawPreview.slice(0, 52) + (rawPreview.length > 52 ? "…" : "");
              const sel = selectedId === conv.id;
              const openPending = conv.pendingActions.filter((a) => !a.completed).length;
              return (
                <button key={conv.id} onClick={() => setSelectedId(conv.id)}
                  className={["w-full text-left px-4 py-4 transition-all border-b border-slate-100 focus:outline-none hover:bg-slate-50",
                    sel ? "bg-indigo-50/70 border-l-[3px] border-l-indigo-600" : "border-l-[3px] border-l-transparent"].join(" ")}>
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0 mt-0.5">
                      <Avatar name={conv.customerName} size="md" />
                      {(conv.status === "new" || conv.status === "needs_human") && (
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 border-2 border-white" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className={`text-[13px] leading-tight truncate ${sel ? "font-semibold text-indigo-900" : "font-semibold text-slate-800"}`}>{conv.customerName}</p>
                        <span className="text-[11px] text-slate-400 shrink-0 mt-px">{formatRelativeTime(conv.updatedAt)}</span>
                      </div>
                      <p className={`text-[12px] truncate mb-2 leading-snug ${isAiDraftPending ? "text-violet-600 font-medium" : "text-slate-500"}`}>{preview}</p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusPill status={conv.status} />
                        {openPending > 0 && (
                          <span className="text-[10px] font-semibold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
                            {openPending} action{openPending > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ═══ CENTRE — AI Receptionist Workspace ════════════════════════════════ */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
        {selected ? (
          <>
            {/* Thread header */}
            <div className="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-3">
                <Avatar name={selected.customerName} size="md" />
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-[15px] text-slate-900">{selected.customerName}</p>
                    <StatusPill status={selected.status} />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {selected.messages.length} message{selected.messages.length !== 1 ? "s" : ""}&nbsp;·&nbsp;Last activity {formatRelativeTime(selected.updatedAt)} ago
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selected.status === "booked" && (
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Booked
                  </div>
                )}
                {selected.status === "needs_human" && (
                  <Button size="sm" variant="outline" className="h-8 text-[12px] gap-1.5" onClick={() => claimConversation(selected.id)}>
                    <UserCheck className="w-3.5 h-3.5" /> Claim Conversation
                  </Button>
                )}
                {selected.status !== "needs_human" && selected.status !== "booked" && (
                  <Button size="sm" variant="outline"
                    className="h-8 text-[12px] gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50 hover:border-amber-400"
                    onClick={() => markNeedsHuman(selected.id)}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Needs Human
                  </Button>
                )}
              </div>
            </div>

            {/* ── 1. Customer Journey Strip ─────────────────────────────────── */}
            <CustomerJourneyStrip stage={selected.journeyStage} />

            {/* Thread */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="max-w-2xl mx-auto">
                {/* Chat messages */}
                {selected.messages.map((msg) => {
                  if (msg.role === "ai_draft" && !msg.approved) return null; // rendered below
                  return <MessageBubble key={msg.id} message={msg} customerName={selected.customerName} />;
                })}

                {/* ── 2. Smart Actions + AI Draft (workspace cards) ─────────── */}
                {pendingDraft && (
                  <>
                    <SmartActionsPanel
                      intent={selected.intent}
                      onSetReply={setReplyText}
                      onNeedsHuman={() => markNeedsHuman(selected.id)}
                      onMarkBooked={() => markBooked(selected.id)}
                    />
                    <AiDraftCard
                      message={pendingDraft}
                      onSend={() => approveDraft(selected.id)}
                      onEdit={(text) => setReplyText(text)}
                      onEscalate={() => markNeedsHuman(selected.id)}
                    />
                  </>
                )}

                {/* Booking suggestion card */}
                {selected.bookingSuggestion && selected.status !== "booked" && (
                  <BookingSuggestionCard
                    suggestion={selected.bookingSuggestion}
                    onBooked={() => markBooked(selected.id)}
                    onOpenCalendar={() => navigate("/calendar")}
                  />
                )}

                <div ref={threadEndRef} />
              </div>
            </div>

            {/* Reply composer */}
            <div className="bg-white border-t border-slate-200 px-6 py-4">
              <div className="max-w-2xl mx-auto">
                {pendingDraft && replyText && (
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-[11px] text-slate-500">Editing AI draft — or</p>
                    <button className="text-[11px] text-indigo-600 font-semibold hover:underline" onClick={() => approveDraft(selected.id)}>
                      approve original instead
                    </button>
                  </div>
                )}
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-300 transition-all">
                  <Textarea
                    placeholder="Write a custom reply, or use the AI draft above…"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="w-full resize-none text-[13px] min-h-[80px] max-h-[160px] border-0 rounded-none focus:ring-0 focus-visible:ring-0 shadow-none px-4 pt-3 pb-2 text-slate-800 placeholder:text-slate-400"
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendCustomReply(selected.id); } }}
                  />
                  <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 bg-slate-50/50">
                    <p className="text-[11px] text-slate-400">⌘ + Enter to send</p>
                    <Button size="sm"
                      className="h-8 text-[12px] gap-1.5 bg-indigo-600 hover:bg-indigo-700 px-4 shadow-sm disabled:opacity-40"
                      disabled={!replyText.trim()} onClick={() => sendCustomReply(selected.id)}>
                      <Send className="w-3.5 h-3.5" /> Send Reply
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="text-[14px]">Select a conversation to get started</p>
            </div>
          </div>
        )}
      </div>

      {/* ═══ RIGHT — Customer context + Pending Actions ═════════════════════════ */}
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
