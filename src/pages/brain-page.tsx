import { useState, useMemo } from "react";
import {
  Bot, Sun, Moon, Brain, Shield, Zap, Target, Timer,
  TrendingUp, MessageSquare, CalendarCheck, RefreshCw, RotateCcw,
  Bell, Banknote, AlertTriangle, CheckCircle2, Clock,
  PlusCircle, Pencil, Trash2, Search, PlayCircle,
  ChevronRight, Globe, Lock, Lightbulb, BookOpen,
  GraduationCap, FlaskConical, Star, XCircle, CalendarDays,
  UserCog, Gauge, Users, Scissors, Droplets, Phone, ShieldAlert,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  buildAiBrainContext,
  queryCustomerByName,
  queryStaffForService,
  queryLapsedCustomers,
  queryCustomersNeedingPatchTest,
  queryBestCancellationFills,
  queryCustomerPreferredStylist,
  type AiBrainContext,
} from "@/lib/ai-brain";
import { type RotaWeek, getWeekKey } from "@/data/rota";
import { format, addDays } from "date-fns";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useTimeOff } from "@/contexts/time-off-context";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StaffMember } from "@/data/staff";

// ─── Minimal service shape used by the simulator ──────────────────────────────
interface UserService {
  name: string;
  price: number;
  requiresDeposit?: boolean;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface KnowledgeCard {
  id: string;
  rule: string;
  category: "business_rules" | "staff_rules" | "customer_rules" | "services" | "policies" | "special_instructions";
  enabled: boolean;
  createdAt: string;
}

interface SimTestResult {
  intent: string;
  confidence: number;
  reasoning: string[];
  knowledgeUsed: string[];
  calendarChecks: string[];
  suggestedReply: string;
  bookingActions: string[];
  decision: "auto_reply" | "needs_approval" | "escalate";
}

// ─── Static demo data ──────────────────────────────────────────────────────────

const INIT_KNOWLEDGE: KnowledgeCard[] = [
  { id: "k1", rule: "We never do colour corrections on Saturdays.", category: "business_rules", enabled: true, createdAt: "20 Jun 2026" },
  { id: "k2", rule: "Sarah never works Mondays.", category: "staff_rules", enabled: true, createdAt: "18 Jun 2026" },
  { id: "k3", rule: "When customers book balayage always recommend a consultation first.", category: "services", enabled: true, createdAt: "15 Jun 2026" },
  { id: "k4", rule: "Deposits required for all balayage and colour correction bookings.", category: "policies", enabled: true, createdAt: "10 Jun 2026" },
  { id: "k5", rule: "Jessica Miller prefers early Thursday mornings with Sarah.", category: "customer_rules", enabled: true, createdAt: "8 Jun 2026" },
  { id: "k6", rule: "We close at 3pm on Christmas Eve.", category: "special_instructions", enabled: true, createdAt: "1 Jun 2026" },
];

const OVERNIGHT = { conversations: 47, booked: 12, rescheduled: 3, cancelled: 2, reminders: 18, revenue: 2840, awaitingApproval: 3, urgent: 1, timeSaved: "3h 20m" };

const AI_ACTIVITY = [
  { id: "a1", text: "Booked Jessica Miller with Sarah — Thursday 2 July 10:00am", type: "booking", time: "2m ago" },
  { id: "a2", text: "Sent reminder to Nina Wilson — appointment tomorrow at 11:00am", type: "reminder", time: "18m ago" },
  { id: "a3", text: "Escalated Ava Davis — cancellation within 24h, awaiting decision", type: "escalated", time: "1h ago" },
  { id: "a4", text: "Learned: Emma prefers late afternoon appointments", type: "learned", time: "2h ago" },
  { id: "a5", text: "Replied to Priya Khan — colour consultation booked for July", type: "booking", time: "3h ago" },
  { id: "a6", text: "Rescheduled Chloe Roberts to Friday 10 July", type: "rescheduled", time: "Yesterday" },
  { id: "a7", text: "Detected: Sarah near capacity on Fridays — flagging for awareness", type: "learned", time: "Yesterday" },
];

const AI_LEARNED = [
  { id: "l1", text: "Jessica consistently prefers Thursday mornings with Sarah", color: "amber" },
  { id: "l2", text: "Emma has cancelled 3 times this year — late afternoon slots suit her better", color: "orange" },
  { id: "l3", text: "Sarah is near full capacity on Fridays after 2pm", color: "red" },
  { id: "l4", text: "Balayage bookings for Christmas are filling up — book out 6 weeks ahead", color: "blue" },
];

const AI_SUGGESTIONS = [
  { id: "s1", text: "Would you like me to suggest Samantha when Sarah is fully booked?" },
  { id: "s2", text: "Would you like me to require deposits for customers with 2+ cancellations this year?" },
];

const BUSINESS_KNOWLEDGE_SECTIONS = [
  { label: "Business Details", status: "synced", updated: "Today, 9:52am" },
  { label: "Opening Hours", status: "synced", updated: "Today, 9:52am" },
  { label: "Staff Profiles", status: "synced", updated: "Today, 9:52am" },
  { label: "Services & Prices", status: "synced", updated: "Today, 9:52am" },
  { label: "Cancellation Policy", status: "synced", updated: "15 Jun 2026" },
  { label: "Deposit Rules", status: "synced", updated: "10 Jun 2026" },
  { label: "Customer Preferences", status: "synced", updated: "Today, 9:52am" },
  { label: "Calendar & Appointments", status: "synced", updated: "Today, 9:52am" },
  { label: "Holidays & Closures", status: "pending", updated: "Not yet set" },
];

const CATEGORY_LABELS: Record<KnowledgeCard["category"], string> = {
  business_rules: "Business Rules",
  staff_rules: "Staff Rules",
  customer_rules: "Customer Rules",
  services: "Services",
  policies: "Policies",
  special_instructions: "Special Instructions",
};

const CATEGORY_COLORS: Record<KnowledgeCard["category"], string> = {
  business_rules: "bg-blue-100 text-blue-700",
  staff_rules: "bg-purple-100 text-purple-700",
  customer_rules: "bg-pink-100 text-pink-700",
  services: "bg-teal-100 text-teal-700",
  policies: "bg-amber-100 text-amber-700",
  special_instructions: "bg-orange-100 text-orange-700",
};

const PERMISSION_DEFS = [
  { key: "answerFAQs", label: "Answer FAQs", description: "Reply to common questions about prices, hours, and services automatically." },
  { key: "bookAppointments", label: "Book Appointments", description: "Confirm new appointment requests without approval for eligible services." },
  { key: "moveAppointments", label: "Move Appointments", description: "Reschedule existing appointments when a customer requests a new time." },
  { key: "cancelAppointments", label: "Cancel Appointments", description: "Process cancellation requests and apply the cancellation policy automatically." },
  { key: "sendReminders", label: "Send Reminders", description: "Automatically send appointment reminders 24h and 48h in advance." },
  { key: "escalateConversations", label: "Escalate Conversations", description: "Flag complex or sensitive conversations for owner review." },
  { key: "collectDeposits", label: "Collect Deposits", description: "Request and process deposit payments for high-value services.", comingSoon: true },
  { key: "offerDiscounts", label: "Offer Discounts", description: "Apply promotional discounts to fill last-minute cancellations automatically.", comingSoon: true },
  { key: "issueRefunds", label: "Issue Refunds", description: "Process refunds for cancelled appointments within the refund policy window.", comingSoon: true },
] as const;

// ─── AI Simulation ────────────────────────────────────────────────────────────

function simulateAI(message: string, rotas: RotaWeek[], staff: StaffMember[], services: UserService[]): SimTestResult {
  const lower = message.toLowerCase();

  if (lower.includes("refund") || lower.includes("complaint") || lower.includes("unhappy") || lower.includes("disgusted")) {
    return {
      intent: "Refund / Complaint",
      confidence: 38,
      reasoning: [
        "Detected complaint or refund language.",
        "Refund requests require owner authorisation — cannot auto-resolve.",
        "Escalating immediately to protect the customer relationship.",
      ],
      knowledgeUsed: ["Refund policy (owner authorisation required)", "Service complaints procedure"],
      calendarChecks: [],
      suggestedReply: "Hi, I'm so sorry to hear about your experience. I've flagged this for the salon owner who will be in touch as soon as possible.",
      bookingActions: ["Conversation escalated to owner", "Refund request logged for review"],
      decision: "escalate",
    };
  }

  if (lower.includes("cancel")) {
    return {
      intent: "Cancellation Request",
      confidence: 74,
      reasoning: [
        "Customer wants to cancel an appointment.",
        "Checked upcoming appointments — found 1 active booking.",
        "Cancellation policy: 48-hour notice required.",
        "Request is within 24 hours — potential cancellation fee applies.",
        "Queuing for owner approval before responding.",
      ],
      knowledgeUsed: ["Cancellation policy (48hr notice)", "Appointment history", "Deposit status"],
      calendarChecks: ["Found 1 upcoming appointment", "48-hour window check: FAILED (within 24h)"],
      suggestedReply: "Hi! I can see your upcoming appointment. Our cancellation policy requires 48 hours' notice — I'll check with the team and get back to you shortly!",
      bookingActions: ["Cancellation flagged for owner review", "Deposit hold maintained pending decision"],
      decision: "needs_approval",
    };
  }

  if (lower.includes("reschedule") || lower.includes("move") || lower.includes("change my")) {
    return {
      intent: "Reschedule Request",
      confidence: 76,
      reasoning: [
        "Customer wants to move their appointment.",
        "Checking current upcoming bookings...",
        "Found 1 active appointment.",
        "Searching for alternative slots with same stylist and service.",
        "3 alternatives found — queuing for confirmation before acting.",
      ],
      knowledgeUsed: ["Customer preference profile", "Stylist availability", "Rota data"],
      calendarChecks: ["Current appointment found", "3 alternative slots identified", "Stylist preference cross-checked"],
      suggestedReply: "Of course! I can move your appointment. I have Thursday 2 July or Friday 3 July available — which would work for you?",
      bookingActions: ["3 alternative slots shortlisted", "Awaiting customer preference before rescheduling"],
      decision: "needs_approval",
    };
  }

  if (lower.includes("price") || lower.includes("cost") || lower.includes("how much") || lower.includes("charge")) {
    const svc = services.find(s => lower.includes(s.name.toLowerCase()));
    return {
      intent: "Price Enquiry",
      confidence: 97,
      reasoning: [
        "Customer is asking about pricing.",
        svc ? `Matched service: ${svc.name} — £${svc.price.toFixed(0)}.` : "Searching service catalogue for relevant prices.",
        "Price information is accurate and public — auto-replying with full confidence.",
      ],
      knowledgeUsed: ["Service catalogue", "Current price list"],
      calendarChecks: [],
      suggestedReply: svc
        ? `Our ${svc.name} is £${svc.price.toFixed(0)}${svc.requiresDeposit ? " and requires a deposit to secure your booking" : ""}. Would you like to book?`
        : "I'd be happy to help with pricing — could you let me know which service you're interested in?",
      bookingActions: [],
      decision: "auto_reply",
    };
  }

  if (lower.includes("book") || lower.includes("appointment") || lower.includes("thursday") || lower.includes("friday") || lower.includes("next week") || lower.includes("schedule")) {
    const staffMentioned = staff.find(s => lower.includes(s.name.toLowerCase()));
    const isColour = lower.includes("balayage") || lower.includes("colour") || lower.includes("highlights");

    // Check rota confirmation for the target week (next Thursday from demo date = 2 Jul 2026)
    const targetDate = addDays(new Date("2026-06-25"), 7);
    const targetWeekKey = getWeekKey(targetDate);
    const rotaForWeek = rotas.find(r => r.weekKey === targetWeekKey);
    const rotaConfirmed = rotaForWeek?.status === "confirmed";
    const rotaIssue = !!(staffMentioned && !rotaConfirmed);

    // Rota unconfirmed for a named stylist is a hard blocker — confidence drops below auto-reply
    let confidence = staffMentioned && !isColour ? 92 : isColour ? 71 : 85;
    if (rotaIssue) confidence = Math.min(confidence, 62);

    const reasoningSteps: string[] = [
      "Customer is requesting an appointment.",
      staffMentioned ? `Detected stylist preference: ${staffMentioned.name}.` : "No stylist specified — checking preference history.",
    ];
    if (isColour) reasoningSteps.push("⚠️ Colour service requires consultation + patch test — cannot auto-book per business rules.");
    reasoningSteps.push("Checking staff rota and availability for requested date...");
    if (rotaIssue) {
      reasoningSteps.push(`⚠️ ${staffMentioned!.name}'s rota for week ${targetWeekKey} is not yet confirmed — cannot guarantee their availability.`);
      reasoningSteps.push("Confidence too low to proceed. Flagging for owner to confirm schedule before replying.");
    } else {
      reasoningSteps.push(confidence >= 90 ? "Rota confirmed — high confidence, replying with available slots." : confidence >= 70 ? "Medium confidence — preparing reply for approval." : "Low confidence — escalating to staff.");
    }

    const calendarChecks: string[] = [
      staffMentioned ? `${staffMentioned.name}'s diary checked` : "All stylists checked",
    ];
    if (rotaIssue) {
      calendarChecks.push(`Rota for week ${targetWeekKey}: ${rotaForWeek ? `status "${rotaForWeek.status}"` : "no rota set"} — unconfirmed`);
      calendarChecks.push("Slot search paused until rota is confirmed by owner");
    } else {
      calendarChecks.push("No public holiday conflicts");
      calendarChecks.push("Lunch break buffer applied");
      calendarChecks.push(isColour ? "3-hour slot required — limited availability" : "1-hour slot — 4 openings found");
    }

    return {
      intent: "Booking Request",
      confidence,
      reasoning: reasoningSteps,
      knowledgeUsed: [
        "Customer preference profile",
        staffMentioned ? `${staffMentioned.name}'s rota and availability` : "All staff availability",
        ...(isColour ? ["Colour service requires consultation first (business rule)", "Patch test policy"] : []),
        ...(rotaIssue ? ["Rota must be confirmed before booking a named stylist"] : []),
      ],
      calendarChecks,
      suggestedReply: rotaIssue
        ? `Hi! I'd love to book you in with ${staffMentioned!.name}. I just need to check their schedule for that week — I'll confirm availability with the team and get back to you shortly!`
        : staffMentioned
          ? `Hi! I can book you in with ${staffMentioned.name}. ${isColour ? "For colour services I'd recommend starting with a free consultation — shall I book that?" : "I have Thursday 2 July at 10:00am or 2:00pm available — which works for you?"}`
          : "Hi! I'd love to get you booked in. What day works best, and do you have a preferred stylist or service?",
      bookingActions: rotaIssue
        ? [`Rota unconfirmed for week ${targetWeekKey} — slot search blocked`, "Flagged for owner to confirm schedule before replying"]
        : isColour
          ? ["Consultation required — slot search paused", "Awaiting owner confirmation to proceed"]
          : ["4 available slots found", "Awaiting customer confirmation to lock in"],
      decision: confidence >= 90 ? "auto_reply" : confidence >= 70 ? "needs_approval" : "escalate",
    };
  }

  if (lower.includes("usual") || lower.includes("regular") || lower.includes("same as last")) {
    return {
      intent: "Usual Appointment Request",
      confidence: 88,
      reasoning: [
        "Customer wants to rebook their usual appointment.",
        "Looking up preference history...",
        "Found: Cut & Blow Dry with Sarah, Thursday mornings.",
        "Checking Sarah's availability for next Thursday...",
        "Confidence slightly below auto-reply threshold — confirming before booking.",
      ],
      knowledgeUsed: ["Customer preference profile", "Last 3 booking records", "Preferred stylist: Sarah"],
      calendarChecks: ["Sarah's diary: Thursday 2 Jul", "2 slots found — 10:00am and 11:30am"],
      suggestedReply: "Hi! Your usual is a Cut & Blow Dry with Sarah on Thursday mornings. I have Thursday 2 July at 10:00am or 11:30am — shall I book one of these?",
      bookingActions: ["Preference matched to history", "2 slots shortlisted for confirmation"],
      decision: "needs_approval",
    };
  }

  return {
    intent: "General Enquiry",
    confidence: 79,
    reasoning: [
      "Message doesn't match a known booking, cancellation, or price pattern.",
      "Searching knowledge base for relevant information...",
      "Found partial match — generating helpful response.",
    ],
    knowledgeUsed: ["Business details", "FAQ knowledge base", "Opening hours"],
    calendarChecks: [],
    suggestedReply: "Hi there! Thanks for getting in touch. How can I help you today? Whether it's booking an appointment, a question about our services, or anything else — I'm here!",
    bookingActions: [],
    decision: "needs_approval",
  };
}

// ─── Small helpers ────────────────────────────────────────────────────────────

function KpiCard({ value, label, sub, gradient }: { value: string; label: string; sub?: string; gradient: string }) {
  return (
    <div className={`rounded-2xl p-5 flex flex-col justify-between min-h-[100px] ${gradient}`}>
      <p className="text-3xl font-bold text-white leading-none">{value}</p>
      <div>
        <p className="text-sm font-semibold text-white/90">{label}</p>
        {sub && <p className="text-xs text-white/60 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function activityDot(type: string) {
  if (type === "booking") return "bg-emerald-500";
  if (type === "reminder") return "bg-blue-500";
  if (type === "escalated") return "bg-red-500";
  if (type === "learned") return "bg-purple-500";
  if (type === "rescheduled") return "bg-amber-500";
  return "bg-slate-400";
}

function activityIcon(type: string) {
  if (type === "booking") return CalendarCheck;
  if (type === "reminder") return Bell;
  if (type === "escalated") return AlertTriangle;
  if (type === "learned") return Lightbulb;
  if (type === "rescheduled") return RotateCcw;
  return Zap;
}

function decisionConfig(decision: SimTestResult["decision"]) {
  if (decision === "auto_reply") return { label: "Auto Reply", bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700", emoji: "🟢" };
  if (decision === "needs_approval") return { label: "Needs Approval", bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-700", dot: "bg-amber-500", badge: "bg-amber-100 text-amber-700", emoji: "🟡" };
  return { label: "Escalate to Human", bg: "bg-red-50", border: "border-red-200", text: "text-red-700", dot: "bg-red-500", badge: "bg-red-100 text-red-700", emoji: "🔴" };
}

function StatCard({ icon: Icon, label, value, sub, color }: { icon: React.ElementType; label: string; value: string | number; sub?: string; color: "blue" | "purple" | "green" | "amber" }) {
  const colors = { blue: "bg-blue-50 text-blue-600 border-blue-100", purple: "bg-purple-50 text-purple-600 border-purple-100", green: "bg-emerald-50 text-emerald-600 border-emerald-100", amber: "bg-amber-50 text-amber-600 border-amber-100" };
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-4 ${colors[color]}`}>
      <div className="w-10 h-10 rounded-lg bg-white/70 flex items-center justify-center shrink-0 shadow-sm">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none">{value}</p>
        <p className="text-xs font-medium opacity-75 mt-0.5">{label}</p>
        {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function QueryCard({ question, fnName, children }: { question: string; fnName: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Zap className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
          <p className="text-sm font-medium text-slate-800 leading-snug">{question}</p>
        </div>
        <code className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono shrink-0 mt-0.5">{fnName}</code>
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function AnswerRow({ label, value, chip }: { label: string; value: string; chip?: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-slate-500">{label}</span>
      <div className="flex items-center gap-2">
        {chip && <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">{chip}</Badge>}
        <span className="font-medium text-slate-800 text-right">{value}</span>
      </div>
    </div>
  );
}

function NoResult({ message }: { message: string }) {
  return <p className="text-sm text-slate-400 italic">{message}</p>;
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function BrainPage() {
  const { user } = useAuth();
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { records: timeOffRecords } = useTimeOff();

  // Load this user's services from localStorage (same key as services page)
  const userServices = useState<UserService[]>(() => {
    try {
      const raw = localStorage.getItem(`services-${user!.id}`);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  })[0];

  const today = useMemo(() => new Date("2026-06-25"), []);
  const tomorrow = format(addDays(today, 1), "yyyy-MM-dd");
  const nextThursday = "2026-07-02";

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const GreetIcon = hour >= 19 ? Moon : Sun;

  // Brain context (for Intelligence tab) — uses real user data, empty arrays for
  // customers/appointments/messages until a customer pipeline is wired in.
  const [compiledAt, setCompiledAt] = useState(() => Date.now());
  const brain = useMemo<AiBrainContext>(() => buildAiBrainContext(
    [], [], [],
    staff, userServices as never,
    timeOffRecords,
    rotas, today,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [compiledAt]);

  const elapsedSec = Math.round((Date.now() - compiledAt) / 1000);
  const jessicaByName     = queryCustomerByName(brain, "Jessica");
  const ninaByName        = queryCustomerByName(brain, "Nina");
  const chloeByName       = queryCustomerByName(brain, "Chloe Roberts");
  const chloeStylists     = chloeByName ? queryCustomerPreferredStylist(brain, chloeByName.id) : null;
  const lapsed8Weeks      = queryLapsedCustomers(brain, 8);
  const patchTestNeeded   = queryCustomersNeedingPatchTest(brain);
  const balayageStaff     = queryStaffForService(brain, "Balayage");
  const cancellationFills = queryBestCancellationFills(brain, tomorrow, "Cut & Blow Dry");
  const jessicaStylist    = jessicaByName ? queryCustomerPreferredStylist(brain, jessicaByName.id) : null;

  // Permissions
  const [permissions, setPermissions] = useState<Record<string, boolean>>({
    answerFAQs: true,
    bookAppointments: true,
    moveAppointments: false,
    cancelAppointments: false,
    sendReminders: true,
    escalateConversations: true,
    collectDeposits: false,
    offerDiscounts: false,
    issueRefunds: false,
  });

  // Knowledge base
  const [knowledge, setKnowledge] = useState<KnowledgeCard[]>(INIT_KNOWLEDGE);
  const [newRule, setNewRule] = useState("");
  const [newCategory, setNewCategory] = useState<KnowledgeCard["category"]>("business_rules");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCat, setFilterCat] = useState<"all" | KnowledgeCard["category"]>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);

  // Test AI
  const [testMessage, setTestMessage] = useState("");
  const [testResult, setTestResult] = useState<SimTestResult | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const filteredKnowledge = knowledge.filter(k => {
    const matchCat = filterCat === "all" || k.category === filterCat;
    const matchSearch = searchQuery === "" || k.rule.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  function addKnowledge() {
    if (!newRule.trim()) return;
    const card: KnowledgeCard = {
      id: `k-${Date.now()}`,
      rule: newRule.trim(),
      category: newCategory,
      enabled: true,
      createdAt: format(today, "d MMM yyyy"),
    };
    setKnowledge(prev => [card, ...prev]);
    setNewRule("");
  }

  function deleteKnowledge(id: string) {
    setKnowledge(prev => prev.filter(k => k.id !== id));
  }

  function toggleEnabled(id: string) {
    setKnowledge(prev => prev.map(k => k.id === id ? { ...k, enabled: !k.enabled } : k));
  }

  function saveEdit(id: string) {
    setKnowledge(prev => prev.map(k => k.id === id ? { ...k, rule: editText } : k));
    setEditingId(null);
  }

  function runTest() {
    if (!testMessage.trim()) return;
    setIsTesting(true);
    setTestResult(null);
    setTimeout(() => {
      setTestResult(simulateAI(testMessage, rotas, staff, userServices));
      setIsTesting(false);
    }, 1600);
  }

  const activeSuggestions = AI_SUGGESTIONS.filter(s => !dismissedSuggestions.includes(s.id));

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 pt-8 pb-6 lg:px-10">
        {/* Greeting row */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-900/50 shrink-0">
              <Bot className="w-8 h-8 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <GreetIcon className="w-4 h-4 text-yellow-400" />
                <p className="text-sm font-medium text-indigo-300">{greeting}, Sarah</p>
              </div>
              <h1 className="text-2xl font-bold text-white leading-tight">Your AI Receptionist</h1>
              <p className="text-sm text-indigo-300 mt-0.5">has been working hard since you last logged in</p>
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Online · Active
            </span>
            <p className="text-xs text-indigo-400">{format(today, "EEEE d MMMM yyyy")}</p>
          </div>
        </div>

        {/* Overnight stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 mb-4">
          {[
            { label: "Conversations", value: OVERNIGHT.conversations, icon: MessageSquare },
            { label: "Booked", value: OVERNIGHT.booked, icon: CalendarCheck },
            { label: "Rescheduled", value: OVERNIGHT.rescheduled, icon: RotateCcw },
            { label: "Cancelled", value: OVERNIGHT.cancelled, icon: XCircle },
            { label: "Reminders sent", value: OVERNIGHT.reminders, icon: Bell },
            { label: "Revenue booked", value: `£${OVERNIGHT.revenue.toLocaleString()}`, icon: Banknote },
            { label: "Time saved", value: OVERNIGHT.timeSaved, icon: Clock },
            { label: "For approval", value: OVERNIGHT.awaitingApproval, icon: Zap },
            { label: "Urgent", value: OVERNIGHT.urgent, icon: AlertTriangle },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-white/5 border border-white/10 rounded-xl p-3 text-center hover:bg-white/10 transition-colors">
              <Icon className="w-4 h-4 text-indigo-300 mx-auto mb-1.5" />
              <p className="text-xl font-bold text-white leading-none">{value}</p>
              <p className="text-[10px] text-indigo-300 mt-1 leading-tight">{label}</p>
            </div>
          ))}
        </div>

        {/* Urgent action banner */}
        {OVERNIGHT.urgent > 0 && (
          <div className="flex items-center gap-3 bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-3">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <p className="text-sm text-red-200 flex-1">
              <span className="font-semibold text-red-100">Ava Davis</span> has requested a cancellation within 24 hours — deposit and cancellation fee decision required.
            </p>
            <button className="text-xs font-semibold text-red-300 hover:text-white transition-colors shrink-0">
              Review →
            </button>
          </div>
        )}
      </div>

      {/* ── TABS ─────────────────────────────────────────────────────────── */}
      <div className="px-6 pt-6 pb-10 lg:px-10">
        <Tabs defaultValue="overview">
          <TabsList className="mb-6 bg-white border border-slate-200 shadow-sm rounded-xl h-11 p-1 gap-0.5">
            <TabsTrigger value="overview" className="rounded-lg gap-2 text-sm font-medium">
              <Gauge className="w-3.5 h-3.5" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="control" className="rounded-lg gap-2 text-sm font-medium">
              <Shield className="w-3.5 h-3.5" />
              Control
            </TabsTrigger>
            <TabsTrigger value="train" className="rounded-lg gap-2 text-sm font-medium">
              <GraduationCap className="w-3.5 h-3.5" />
              Train
            </TabsTrigger>
            <TabsTrigger value="test" className="rounded-lg gap-2 text-sm font-medium">
              <FlaskConical className="w-3.5 h-3.5" />
              Test
            </TabsTrigger>
            <TabsTrigger value="intelligence" className="rounded-lg gap-2 text-sm font-medium">
              <Brain className="w-3.5 h-3.5" />
              Intelligence
            </TabsTrigger>
          </TabsList>

          {/* ── OVERVIEW TAB ──────────────────────────────────────────── */}
          <TabsContent value="overview" className="mt-0 space-y-6">
            {/* AI Performance KPIs */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">AI Performance</h2>
                <span className="text-xs text-slate-400">Last 30 days</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3">
                <KpiCard value="89%" label="Automation Rate" sub="Messages handled without human" gradient="bg-gradient-to-br from-indigo-600 to-indigo-800" />
                <KpiCard value="91%" label="Average Confidence" sub="AI certainty score across replies" gradient="bg-gradient-to-br from-violet-600 to-violet-800" />
                <KpiCard value="47s" label="Avg Response Time" sub="From message received to reply sent" gradient="bg-gradient-to-br from-blue-600 to-blue-800" />
                <KpiCard value="2,341" label="Messages Handled" sub="Automatically by your AI" gradient="bg-gradient-to-br from-emerald-600 to-emerald-800" />
                <KpiCard value="187" label="Appointments Booked" sub="Confirmed without owner input" gradient="bg-gradient-to-br from-teal-600 to-teal-800" />
                <KpiCard value="34" label="Appointments Rescheduled" sub="Customer requests handled" gradient="bg-gradient-to-br from-cyan-600 to-cyan-800" />
                <KpiCard value="23" label="Escalations" sub="Complex cases flagged for review" gradient="bg-gradient-to-br from-amber-600 to-amber-800" />
                <KpiCard value="156h" label="Admin Time Saved" sub="Equivalent to 3.9 working weeks" gradient="bg-gradient-to-br from-orange-600 to-orange-800" />
                <KpiCard value="£41,200" label="Revenue Generated" sub="Booked directly by your AI" gradient="bg-gradient-to-br from-rose-600 to-rose-800" />
              </div>
            </div>

            {/* What AI Learned + Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* What AI Learned */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <h2 className="text-base font-semibold text-slate-900">What Your AI Learned</h2>
                </div>
                <div className="space-y-3">
                  {AI_LEARNED.map(item => (
                    <div key={item.id} className={`rounded-xl border p-4 flex items-start gap-3 ${item.color === "amber" ? "bg-amber-50 border-amber-100" : item.color === "orange" ? "bg-orange-50 border-orange-100" : item.color === "red" ? "bg-red-50 border-red-100" : "bg-blue-50 border-blue-100"}`}>
                      <Lightbulb className={`w-4 h-4 mt-0.5 shrink-0 ${item.color === "amber" ? "text-amber-500" : item.color === "orange" ? "text-orange-500" : item.color === "red" ? "text-red-500" : "text-blue-500"}`} />
                      <p className={`text-sm font-medium ${item.color === "amber" ? "text-amber-800" : item.color === "orange" ? "text-orange-800" : item.color === "red" ? "text-red-800" : "text-blue-800"}`}>{item.text}</p>
                    </div>
                  ))}

                  {/* AI Suggestions */}
                  {activeSuggestions.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">AI Suggestions</p>
                      {activeSuggestions.map(s => (
                        <div key={s.id} className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 flex items-start gap-3 mb-2">
                          <Bot className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                          <p className="text-sm text-indigo-800 flex-1">{s.text}</p>
                          <div className="flex gap-1 shrink-0">
                            <button className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors">Yes</button>
                            <span className="text-indigo-300">·</span>
                            <button
                              className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
                              onClick={() => setDismissedSuggestions(prev => [...prev, s.id])}
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* AI Activity Timeline */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Zap className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-semibold text-slate-900">AI Activity</h2>
                  <span className="text-xs text-slate-400">Last 24 hours</span>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  {AI_ACTIVITY.map((item, i) => {
                    const Icon = activityIcon(item.type);
                    return (
                      <div key={item.id} className={`flex items-start gap-3 px-4 py-3.5 ${i < AI_ACTIVITY.length - 1 ? "border-b border-slate-100" : ""}`}>
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${activityDot(item.type).replace("bg-", "bg-").replace("-500", "-100")}`}>
                          <Icon className={`w-3.5 h-3.5 ${item.type === "booking" ? "text-emerald-600" : item.type === "reminder" ? "text-blue-600" : item.type === "escalated" ? "text-red-600" : item.type === "learned" ? "text-purple-600" : "text-amber-600"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-700 leading-snug">{item.text}</p>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0 mt-0.5">{item.time}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ── CONTROL TAB ───────────────────────────────────────────── */}
          <TabsContent value="control" className="mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Permissions */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Shield className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-semibold text-slate-900">AI Permissions</h2>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
                  {PERMISSION_DEFS.map(perm => {
                    const isComingSoon = "comingSoon" in perm && perm.comingSoon;
                    return (
                      <div key={perm.key} className="flex items-start gap-4 px-5 py-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-800">{perm.label}</p>
                            {isComingSoon && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
                                <Lock className="w-2.5 h-2.5" />
                                Soon
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 leading-snug">{perm.description}</p>
                        </div>
                        <Switch
                          checked={!!permissions[perm.key]}
                          onCheckedChange={v => !isComingSoon && setPermissions(prev => ({ ...prev, [perm.key]: v }))}
                          disabled={isComingSoon}
                          className="mt-0.5 shrink-0"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Decision Rules */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Target className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-semibold text-slate-900">AI Decision Rules</h2>
                </div>

                {/* Confidence bands */}
                <div className="space-y-3 mb-6">
                  <div className="bg-white rounded-2xl border border-emerald-200 p-5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Above 90% confidence
                      </span>
                      <span className="text-xs font-mono bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded">≥ 90%</span>
                    </div>
                    <p className="text-sm text-slate-600">Your AI <span className="font-semibold text-emerald-700">automatically replies</span> without waiting for approval. Fast, confident, accurate.</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-amber-200 p-5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        70–89% confidence
                      </span>
                      <span className="text-xs font-mono bg-amber-50 text-amber-600 px-2 py-0.5 rounded">70–89%</span>
                    </div>
                    <p className="text-sm text-slate-600">AI <span className="font-semibold text-amber-700">prepares the reply</span> and places it in your approval queue. You review, tweak, and send.</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-red-200 p-5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        Below 70% confidence
                      </span>
                      <span className="text-xs font-mono bg-red-50 text-red-600 px-2 py-0.5 rounded">&lt; 70%</span>
                    </div>
                    <p className="text-sm text-slate-600">AI <span className="font-semibold text-red-700">escalates immediately</span> to your team. Never lets a difficult conversation go wrong.</p>
                  </div>
                </div>

                {/* Visual workflow */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-4">How messages flow</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="flex flex-col items-center">
                      <div className="w-20 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center">
                        <p className="text-[10px] font-semibold text-slate-600 text-center leading-tight">Customer<br/>Message</p>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <div className="flex flex-col items-center">
                      <div className="w-20 h-10 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                        <p className="text-[10px] font-semibold text-indigo-700 text-center leading-tight">AI Analyses<br/>&amp; Scores</p>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-px bg-emerald-400" />
                        <div className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1">
                          <p className="text-[10px] font-semibold text-emerald-700 whitespace-nowrap">🟢 Auto Reply</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-px bg-amber-400" />
                        <div className="rounded-md bg-amber-50 border border-amber-200 px-2 py-1">
                          <p className="text-[10px] font-semibold text-amber-700 whitespace-nowrap">🟡 For Approval</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-px bg-red-400" />
                        <div className="rounded-md bg-red-50 border border-red-200 px-2 py-1">
                          <p className="text-[10px] font-semibold text-red-700 whitespace-nowrap">🔴 Escalate</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ── TRAIN TAB ─────────────────────────────────────────────── */}
          <TabsContent value="train" className="mt-0 space-y-6">
            {/* Teach Your AI */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Teach Your AI</h2>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <p className="text-sm text-slate-600 mb-4">
                  Type any rule or piece of business knowledge in plain English. Your AI will apply it to every future conversation.
                </p>
                <Textarea
                  value={newRule}
                  onChange={e => setNewRule(e.target.value)}
                  placeholder={"e.g. \"We never do colour corrections on Saturdays.\"\ne.g. \"Emma is allergic to bleach.\"\ne.g. \"Always offer a consultation before balayage.\""}
                  className="min-h-[100px] text-sm resize-none mb-4"
                  onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { addKnowledge(); } }}
                />
                <div className="flex items-center gap-3">
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value as KnowledgeCard["category"])}
                    className="flex-1 h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {(Object.entries(CATEGORY_LABELS) as [KnowledgeCard["category"], string][]).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                  <Button
                    onClick={addKnowledge}
                    disabled={!newRule.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shrink-0"
                  >
                    <GraduationCap className="w-4 h-4" />
                    Teach AI
                  </Button>
                </div>
                <p className="text-xs text-slate-400 mt-2">Tip: Press ⌘+Enter to save quickly</p>
              </div>
            </div>

            {/* Knowledge cards */}
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-semibold text-slate-900">Business Knowledge</h2>
                  <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">{knowledge.filter(k => k.enabled).length} active</span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="h-8 pl-8 text-xs w-48 border-slate-200"
                  />
                </div>
              </div>

              {/* Category filters */}
              <div className="flex flex-wrap gap-2 mb-4">
                {(["all", "business_rules", "staff_rules", "customer_rules", "services", "policies", "special_instructions"] as const).map(cat => (
                  <button
                    key={cat}
                    onClick={() => setFilterCat(cat)}
                    className={`text-xs font-medium px-3 py-1 rounded-full border transition-colors ${filterCat === cat ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"}`}
                  >
                    {cat === "all" ? "All" : CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              {/* Cards */}
              <div className="space-y-3">
                {filteredKnowledge.length === 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                    <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">No knowledge found matching your search.</p>
                  </div>
                )}
                {filteredKnowledge.map(card => (
                  <div
                    key={card.id}
                    className={`bg-white rounded-2xl border p-4 flex items-start gap-4 transition-opacity ${card.enabled ? "border-slate-200 opacity-100" : "border-slate-100 opacity-60"}`}
                  >
                    <div className="flex-1 min-w-0">
                      {editingId === card.id ? (
                        <div className="space-y-2">
                          <Input
                            value={editText}
                            onChange={e => setEditText(e.target.value)}
                            className="text-sm"
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <Button size="sm" className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => saveEdit(card.id)}>Save</Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingId(null)}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-slate-800 leading-snug mb-2">"{card.rule}"</p>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLORS[card.category]}`}>
                              {CATEGORY_LABELS[card.category]}
                            </span>
                            <span className="text-[10px] text-slate-400">{card.createdAt}</span>
                            {!card.enabled && <span className="text-[10px] text-slate-400 italic">Disabled</span>}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={card.enabled}
                        onCheckedChange={() => toggleEnabled(card.id)}
                        className="scale-75"
                      />
                      {editingId !== card.id && (
                        <>
                          <button
                            className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center transition-colors"
                            onClick={() => { setEditingId(card.id); setEditText(card.rule); }}
                          >
                            <Pencil className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                          <button
                            className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center transition-colors"
                            onClick={() => deleteKnowledge(card.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Business Knowledge Sync */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">What Your AI Knows</h2>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                {BUSINESS_KNOWLEDGE_SECTIONS.map((sec, i) => (
                  <div
                    key={sec.label}
                    className={`flex items-center justify-between px-5 py-3.5 ${i < BUSINESS_KNOWLEDGE_SECTIONS.length - 1 ? "border-b border-slate-100" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${sec.status === "synced" ? "bg-emerald-500" : "bg-amber-400"}`} />
                      <p className="text-sm font-medium text-slate-800">{sec.label}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sec.status === "synced" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                        {sec.status === "synced" ? "Synced" : "Pending"}
                      </span>
                      <span className="text-xs text-slate-400">{sec.updated}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* ── TEST TAB ──────────────────────────────────────────────── */}
          <TabsContent value="test" className="mt-0 space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <FlaskConical className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Test Your AI</h2>
              </div>
              <p className="text-sm text-slate-500 mb-4">
                Type any customer message and see exactly how your AI would respond — before it ever reaches a real customer.
              </p>

              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Customer Message</p>
                <Textarea
                  value={testMessage}
                  onChange={e => setTestMessage(e.target.value)}
                  placeholder={"Try:\n• \"Can I book Sarah next Thursday?\"\n• \"I need to cancel tomorrow.\"\n• \"How much is balayage?\"\n• \"I want my usual appointment.\"\n• \"I want a refund for my last visit.\""}
                  className="min-h-[110px] text-sm resize-none mb-4"
                  onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { runTest(); } }}
                />
                <div className="flex items-center gap-3">
                  <Button
                    onClick={runTest}
                    disabled={!testMessage.trim() || isTesting}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
                  >
                    {isTesting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Thinking...
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-4 h-4" />
                        Test AI
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-slate-400">⌘+Enter to run</p>
                  {testResult && (
                    <button
                      className="ml-auto text-xs text-slate-400 hover:text-slate-600 transition-colors"
                      onClick={() => { setTestResult(null); setTestMessage(""); }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Simulation result */}
            {isTesting && (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center mx-auto mb-3">
                  <Bot className="w-6 h-6 text-indigo-500" />
                </div>
                <p className="text-sm font-semibold text-slate-700 mb-1">Your AI is thinking...</p>
                <p className="text-xs text-slate-400">Analysing intent, checking calendar, consulting knowledge base</p>
                <div className="flex justify-center gap-1 mt-4">
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}

            {testResult && !isTesting && (() => {
              const dc = decisionConfig(testResult.decision);
              const confidenceColor = testResult.confidence >= 90 ? "text-emerald-600" : testResult.confidence >= 70 ? "text-amber-600" : "text-red-600";
              const confidenceBg = testResult.confidence >= 90 ? "bg-emerald-50" : testResult.confidence >= 70 ? "bg-amber-50" : "bg-red-50";
              const confidenceBar = testResult.confidence >= 90 ? "bg-emerald-500" : testResult.confidence >= 70 ? "bg-amber-500" : "bg-red-500";
              return (
                <div className="space-y-4">
                  {/* Decision banner */}
                  <div className={`rounded-2xl border p-5 flex items-center gap-4 ${dc.bg} ${dc.border}`}>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0 ${dc.badge}`}>
                      {dc.emoji}
                    </div>
                    <div className="flex-1">
                      <p className={`text-lg font-bold ${dc.text}`}>{dc.label}</p>
                      <p className={`text-sm ${dc.text} opacity-75`}>
                        {testResult.decision === "auto_reply" ? "This message would be replied to automatically." : testResult.decision === "needs_approval" ? "This reply would be queued for your review before sending." : "This conversation would be flagged immediately for human attention."}
                      </p>
                    </div>
                    <div className={`rounded-xl px-4 py-2 text-center ${dc.badge}`}>
                      <p className={`text-2xl font-bold ${dc.text}`}>{testResult.confidence}%</p>
                      <p className={`text-xs ${dc.text} opacity-75`}>Confidence</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* AI Reasoning */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">AI Reasoning</p>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-xs font-medium text-slate-600">Intent detected:</span>
                          <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">{testResult.intent}</span>
                        </div>
                        {testResult.reasoning.map((step, i) => (
                          <div key={i} className="flex items-start gap-2.5">
                            <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                            <p className="text-sm text-slate-700 leading-snug">{step}</p>
                          </div>
                        ))}
                        {/* Confidence bar */}
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-slate-500">Confidence score</span>
                            <span className={`font-bold ${confidenceColor}`}>{testResult.confidence}%</span>
                          </div>
                          <div className={`h-2 rounded-full ${confidenceBg} overflow-hidden`}>
                            <div className={`h-full rounded-full ${confidenceBar} transition-all duration-1000`} style={{ width: `${testResult.confidence}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Knowledge + Calendar */}
                    <div className="space-y-4">
                      {testResult.knowledgeUsed.length > 0 && (
                        <div className="bg-white rounded-2xl border border-slate-200 p-5">
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Knowledge Used</p>
                          <div className="space-y-2">
                            {testResult.knowledgeUsed.map((k, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <BookOpen className="w-3.5 h-3.5 text-indigo-400 mt-0.5 shrink-0" />
                                <p className="text-sm text-slate-700">{k}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {testResult.calendarChecks.length > 0 && (
                        <div className="bg-white rounded-2xl border border-slate-200 p-5">
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Calendar Checks</p>
                          <div className="space-y-2">
                            {testResult.calendarChecks.map((c, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <CalendarDays className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
                                <p className="text-sm text-slate-700">{c}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Suggested reply */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Suggested Reply</p>
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-800 leading-relaxed italic">"{testResult.suggestedReply}"</p>
                    </div>
                    {testResult.bookingActions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Booking Actions</p>
                        <div className="space-y-1">
                          {testResult.bookingActions.map((a, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <CalendarCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <p className="text-sm text-slate-700">{a}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </TabsContent>

          {/* ── INTELLIGENCE TAB (preserved) ─────────────────────────── */}
          <TabsContent value="intelligence" className="mt-0 space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-sm">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900">AI Intelligence Layer</h2>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">
                    Compiled {elapsedSec < 5 ? "just now" : `${elapsedSec}s ago`} · {format(today, "d MMMM yyyy")}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" className="gap-2 shrink-0" onClick={() => setCompiledAt(Date.now())}>
                <RefreshCw className="w-3.5 h-3.5" />
                Recompile
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard icon={Users} label="Customers Profiled" value={brain.meta.customerCount} color="blue" />
              <StatCard icon={UserCog} label="Staff Tracked" value={brain.meta.staffCount} color="purple" />
              <StatCard icon={Scissors} label="Services Known" value={brain.meta.serviceCount} color="green" />
              <StatCard icon={CalendarDays} label="Appointments Indexed" value={brain.meta.totalAppointmentsIndexed} color="amber" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Query Console */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-blue-600" />
                  <h3 className="font-semibold text-slate-800">Live Query Console</h3>
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5">pre-computed</Badge>
                </div>

                <QueryCard question="Book Jessica with Sarah next Thursday (2 Jul)" fnName="queryCustomerByName + queryCustomerPreferredStylist">
                  {jessicaByName ? (
                    <div className="space-y-0.5">
                      <AnswerRow label="Customer" value={jessicaByName.name} chip={jessicaByName.status.toUpperCase()} />
                      <AnswerRow label="Preferred stylist" value={jessicaStylist?.name ?? "—"} />
                      <AnswerRow label="Usual service" value={jessicaByName.preferredService ?? "—"} />
                      <AnswerRow label="Preferred day" value={jessicaByName.preferredDay ?? "—"} />
                      <AnswerRow label="Next Thursday" value={nextThursday} />
                      {jessicaByName.nextAppointmentDate && (
                        <div className="mt-2 pt-2 border-t border-slate-100">
                          <p className="text-xs text-amber-600 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Already has appointment on {jessicaByName.nextAppointmentDate}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : <NoResult message="Customer not found" />}
                </QueryCard>

                <QueryCard question="Move Nina to Friday — what do we know?" fnName="queryCustomerByName">
                  {ninaByName ? (
                    <div className="space-y-0.5">
                      <AnswerRow label="Customer" value={ninaByName.name} chip={ninaByName.status.toUpperCase()} />
                      <AnswerRow label="Preferred day" value={ninaByName.preferredDay ?? "—"} />
                      <AnswerRow label="Preferred stylist" value={ninaByName.preferredStylist ?? "—"} />
                      {ninaByName.upcomingAppointments.length > 0 ? (
                        <>
                          <AnswerRow label="Current appointment" value={`${ninaByName.upcomingAppointments[0].date} ${ninaByName.upcomingAppointments[0].startTime}`} />
                          <AnswerRow label="Service" value={ninaByName.upcomingAppointments[0].service} />
                        </>
                      ) : (
                        <p className="text-xs text-slate-400 mt-1 italic">No upcoming appointment</p>
                      )}
                    </div>
                  ) : <NoResult message="Customer not found" />}
                </QueryCard>

                <QueryCard question="Who has not booked in 8 weeks?" fnName="queryLapsedCustomers(brain, 8)">
                  {lapsed8Weeks.length > 0 ? (
                    <div className="space-y-2">
                      {lapsed8Weeks.map(c => (
                        <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{c.name}</p>
                            <p className="text-xs text-slate-500">{c.phone}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full">
                            <Clock className="w-3 h-3" />
                            {c.weeksSinceLastVisit}w ago
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-emerald-600 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      All customers active within 8 weeks
                    </p>
                  )}
                </QueryCard>

                <QueryCard question={`Who can fill tomorrow's cancellation? (${tomorrow})`} fnName="queryBestCancellationFills">
                  {cancellationFills.length > 0 ? (
                    <div className="space-y-2">
                      {cancellationFills.map(({ customer: c, contactMethod, reason }) => (
                        <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-medium text-slate-800">{c.name}</p>
                              {c.status === "vip" && <Star className="w-3 h-3 text-amber-500" />}
                            </div>
                            <p className="text-xs text-slate-500">{reason}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span className="text-xs text-slate-600">{contactMethod}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <NoResult message="No suitable candidates found" />}
                </QueryCard>

                <QueryCard question="Which stylist performs Balayage?" fnName="queryStaffForService(brain, 'Balayage')">
                  {balayageStaff.length > 0 ? (
                    <div className="space-y-2">
                      {balayageStaff.map(sm => (
                        <div key={sm.id} className="flex items-center gap-3 py-1 border-b border-slate-50 last:border-0">
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ backgroundColor: sm.colorHex }}>
                            {sm.name[0]}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium text-slate-800">{sm.name}</p>
                            <p className="text-xs text-slate-500">{sm.role}</p>
                          </div>
                          <Badge variant={sm.availableToday ? "default" : "outline"} className="text-[10px] h-4 px-1.5">
                            {sm.availableToday ? "In today" : "Not today"}
                          </Badge>
                        </div>
                      ))}
                      <p className="text-xs text-amber-600 flex items-center gap-1 pt-1">
                        <ShieldAlert className="w-3 h-3" />
                        Balayage requires patch test + deposit. AI cannot auto-book.
                      </p>
                    </div>
                  ) : <NoResult message="No staff found for this service" />}
                </QueryCard>

                <QueryCard question="Which customers need patch tests?" fnName="queryCustomersNeedingPatchTest">
                  {patchTestNeeded.length > 0 ? (
                    <div className="space-y-2">
                      {patchTestNeeded.map(c => (
                        <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{c.name}</p>
                            <p className="text-xs text-slate-500">{c.patchTestStatus}</p>
                          </div>
                          <span className="text-xs font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Droplets className="w-3 h-3" />
                            Required
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-emerald-600 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      All patch tests up to date
                    </p>
                  )}
                </QueryCard>
              </div>

              {/* Intelligence Alerts */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <h3 className="font-semibold text-slate-800">Intelligence Alerts</h3>
                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Lapsed (&gt;8 wks)</p>
                    <span className="text-sm font-bold text-amber-700">{brain.intelligence.lapsedCustomers.length}</span>
                  </div>
                  {brain.intelligence.lapsedCustomers.length === 0 ? (
                    <p className="text-xs text-amber-600">None — all customers active</p>
                  ) : brain.intelligence.lapsedCustomers.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-amber-800">{c.name}</p>
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">{c.weeksSince}w</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">Patch Tests Due</p>
                    <span className="text-sm font-bold text-red-700">{brain.intelligence.customersNeedingPatchTest.length}</span>
                  </div>
                  {brain.intelligence.customersNeedingPatchTest.length === 0 ? (
                    <p className="text-xs text-red-600">None outstanding</p>
                  ) : brain.intelligence.customersNeedingPatchTest.map(c => (
                    <div key={c.customerId} className="flex items-start gap-1.5 py-1">
                      <Droplets className="w-3 h-3 text-red-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-red-800">{c.name}</p>
                        <p className="text-[10px] text-red-500">{c.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-orange-100 bg-orange-50 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-orange-700 uppercase tracking-wide">Cancellation Risks</p>
                    <span className="text-sm font-bold text-orange-700">{brain.intelligence.cancellationRisks.length}</span>
                  </div>
                  {brain.intelligence.cancellationRisks.length === 0 ? (
                    <p className="text-xs text-orange-600">No flags</p>
                  ) : brain.intelligence.cancellationRisks.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-orange-800">{c.name}</p>
                      <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">{c.cancelRate}%</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-purple-100 bg-purple-50 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide">No-Show Risks</p>
                    <span className="text-sm font-bold text-purple-700">{brain.intelligence.noShowRisks.length}</span>
                  </div>
                  {brain.intelligence.noShowRisks.length === 0 ? (
                    <p className="text-xs text-purple-600">No flags</p>
                  ) : brain.intelligence.noShowRisks.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-purple-800">{c.name}</p>
                      <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-medium">{c.noShowRate}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
