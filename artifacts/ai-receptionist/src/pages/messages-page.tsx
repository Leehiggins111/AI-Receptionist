import { useState, useRef, useEffect, useMemo } from "react";
import {
  DEMO_CONVERSATIONS,
  STATUS_CONFIG,
  type Conversation,
  type MessageStatus,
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
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  CalendarDays,
  UserCheck,
  Send,
  Pencil,
  Phone,
  Clock,
  Tag,
  Users,
  Scissors,
  Star,
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  format,
  parseISO,
  differenceInMinutes,
  differenceInHours,
  isToday,
  isYesterday,
} from "date-fns";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(iso: string): string {
  const d = parseISO(iso);
  const now = new Date("2026-06-25T09:52:00Z");
  const mins = differenceInMinutes(now, d);
  const hours = differenceInHours(now, d);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24 && isToday(d)) return `${hours}h`;
  if (isYesterday(d)) return `Yesterday`;
  return format(d, "d MMM");
}

function formatTime(iso: string): string {
  const d = parseISO(iso);
  const now = new Date("2026-06-25T09:52:00Z");
  const mins = differenceInMinutes(now, d);
  const hours = differenceInHours(now, d);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (hours < 24 && isToday(d)) return `${hours}h ago`;
  if (isYesterday(d)) return `Yesterday at ${format(d, "h:mm a")}`;
  return format(d, "d MMM 'at' h:mm a");
}

function avatarBg(name: string): string {
  const colors = [
    "#4F46E5", "#7C3AED", "#DB2777", "#059669",
    "#D97706", "#0891B2", "#DC2626", "#2563EB",
  ];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % colors.length;
  return colors[h];
}

function initials(name: string): string {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

// ─── Status pill ──────────────────────────────────────────────────────────────

function StatusPill({ status }: { status: MessageStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const sz =
    size === "sm" ? "w-7 h-7 text-[10px]" :
    size === "lg" ? "w-11 h-11 text-sm" :
    "w-9 h-9 text-xs";
  return (
    <div
      className={`${sz} rounded-full flex items-center justify-center text-white font-bold shrink-0`}
      style={{ backgroundColor: avatarBg(name) }}
    >
      {initials(name)}
    </div>
  );
}

// ─── Conversation list item ───────────────────────────────────────────────────

function ConvItem({
  conv,
  selected,
  onClick,
}: {
  conv: Conversation;
  selected: boolean;
  onClick: () => void;
}) {
  const last = conv.messages[conv.messages.length - 1];
  const isAiDraftPending =
    last?.role === "ai_draft" && !last.approved;
  const previewPrefix = isAiDraftPending ? "✦ AI Draft: " : "";
  const rawPreview = last?.content.replace(/\n/g, " ") ?? "";
  const preview =
    previewPrefix +
    rawPreview.slice(0, 52) +
    (rawPreview.length > 52 ? "…" : "");

  return (
    <button
      onClick={onClick}
      className={[
        "w-full text-left px-4 py-4 transition-all border-b border-slate-100",
        "hover:bg-slate-50 focus:outline-none",
        selected
          ? "bg-indigo-50/70 border-l-[3px] border-l-indigo-600"
          : "border-l-[3px] border-l-transparent",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <div className="relative shrink-0 mt-0.5">
          <Avatar name={conv.customerName} size="md" />
          {(conv.status === "new" || conv.status === "needs_human") && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 border-2 border-white" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p
              className={`text-[13px] leading-tight truncate ${
                selected ? "font-semibold text-indigo-900" : "font-semibold text-slate-800"
              }`}
            >
              {conv.customerName}
            </p>
            <span className="text-[11px] text-slate-400 shrink-0 mt-px">
              {formatRelativeTime(conv.updatedAt)}
            </span>
          </div>
          <p
            className={`text-[12px] truncate mb-2 leading-snug ${
              isAiDraftPending ? "text-violet-600 font-medium" : "text-slate-500"
            }`}
          >
            {preview}
          </p>
          <StatusPill status={conv.status} />
        </div>
      </div>
    </button>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────

function MessageBubble({
  message,
  customerName,
  onApproveDraft,
  onEditDraft,
}: {
  message: Conversation["messages"][number];
  customerName: string;
  onApproveDraft: () => void;
  onEditDraft: (text: string) => void;
}) {
  // Outbound (owner sent or approved AI)
  if (message.role === "owner" || (message.role === "ai_draft" && message.approved)) {
    const isApprovedAi = message.role === "ai_draft" && message.approved;
    return (
      <div className="flex flex-col items-end mb-5">
        {isApprovedAi && (
          <p className="text-[11px] text-violet-500 font-medium mb-1.5 flex items-center gap-1 pr-1">
            <Sparkles className="w-3 h-3" /> Sent via AI
          </p>
        )}
        <div className="max-w-[78%]">
          <div className="bg-indigo-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm text-[13px] leading-relaxed whitespace-pre-wrap shadow-sm">
            {message.content}
          </div>
          <p className="text-[11px] text-slate-400 text-right mt-1.5">
            {formatTime(message.timestamp)}
          </p>
        </div>
      </div>
    );
  }

  // AI draft awaiting approval
  if (message.role === "ai_draft") {
    return (
      <div className="flex gap-3 mb-5">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shrink-0 mt-0.5 shadow-md">
          <Sparkles className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="max-w-[78%]">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] font-bold text-violet-700 tracking-wide uppercase">
              AI Draft
            </span>
            <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-semibold">
              Awaiting Approval
            </span>
          </div>
          <div className="bg-white border border-violet-200 border-dashed px-4 py-3.5 rounded-2xl rounded-tl-sm text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap shadow-sm">
            {message.content}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <Button
              size="sm"
              className="h-8 text-[12px] bg-emerald-600 hover:bg-emerald-700 gap-1.5 px-3 shadow-sm"
              onClick={onApproveDraft}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve & Send
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[12px] gap-1.5 px-3"
              onClick={() => onEditDraft(message.content)}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Draft
            </Button>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">{formatTime(message.timestamp)}</p>
        </div>
      </div>
    );
  }

  // Inbound customer message
  return (
    <div className="flex gap-3 mb-5">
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

// ─── Collapsible section ──────────────────────────────────────────────────────

function Section({
  title,
  children,
  defaultOpen = true,
  icon,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50/80 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          {icon && <span className="text-slate-400">{icon}</span>}
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">
            {title}
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-3 h-3 text-slate-400" />
        ) : (
          <ChevronDown className="w-3 h-3 text-slate-400" />
        )}
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

// ─── Customer context panel ───────────────────────────────────────────────────

function CustomerContextPanel({ customerId }: { customerId: number }) {
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { records: timeOffRecords } = useTimeOff();
  const today = useMemo(() => new Date("2026-06-25"), []);

  const brain = useMemo(
    () =>
      buildAiBrainContext(
        DEMO_CUSTOMERS,
        DEMO_CUSTOMER_APPOINTMENTS,
        DEMO_CUSTOMER_MESSAGES,
        staff.length > 0 ? staff : DEMO_STAFF,
        DEMO_SERVICES,
        timeOffRecords.length > 0 ? timeOffRecords : DEMO_TIME_OFF,
        rotas,
        today,
      ),
    [staff, timeOffRecords, rotas, today],
  );

  const customer = DEMO_CUSTOMERS.find((c) => c.id === customerId);
  const ck = brain.customers.find((c) => c.id === customerId);
  const prefs = BOOKING_PREFERENCES[customerId];

  if (!customer || !ck) return null;

  const tierClasses: Record<string, string> = {
    Excellent: "bg-emerald-100 text-emerald-700",
    Good:      "bg-blue-100 text-blue-700",
    Average:   "bg-amber-100 text-amber-700",
    "At Risk": "bg-red-100 text-red-700",
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Identity card */}
      <div className="px-4 pt-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3 mb-3">
          <Avatar name={customer.name} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <p className="font-bold text-slate-900 text-[14px] leading-tight">{customer.name}</p>
              {customer.status === "vip" && (
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
              )}
            </div>
            <p className="text-[12px] text-slate-500 capitalize">{customer.status} customer</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[12px] text-slate-600 mb-2.5">
          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {customer.phone}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-bold px-2 py-1 rounded-full ${tierClasses[ck.healthTier] ?? "bg-slate-100 text-slate-600"}`}
          >
            {ck.healthTier} health
          </span>
          <span className="text-[11px] text-slate-400">Score: {ck.healthScore}/100</span>
        </div>
      </div>

      {/* Alerts */}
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

      {/* Appointments */}
      <Section title="Appointments" icon={<CalendarDays className="w-3 h-3" />}>
        {ck.nextAppointmentDate ? (
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 mb-3">
            <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wide mb-1">
              Next appointment
            </p>
            <p className="text-[13px] font-semibold text-indigo-900">{ck.nextAppointmentDate}</p>
            <p className="text-[12px] text-indigo-600 mt-0.5">
              {ck.nextAppointmentService} · {ck.nextAppointmentStaff}
            </p>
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
                  <span
                    className={`ml-1 font-normal ${ck.weeksSinceLastVisit >= 8 ? "text-amber-500" : "text-slate-400"}`}
                  >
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

      {/* Booking preferences */}
      <Section title="Preferences" icon={<Users className="w-3 h-3" />}>
        <div className="space-y-2.5">
          {ck.preferredStylist && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" /> Stylist
              </span>
              <span className="font-semibold text-slate-800">{ck.preferredStylist}</span>
            </div>
          )}
          {ck.preferredService && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-slate-400" /> Service
              </span>
              <span className="font-semibold text-slate-800">{ck.preferredService}</span>
            </div>
          )}
          {prefs?.preferredDays && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400" /> Day
              </span>
              <span className="font-semibold text-slate-800">{prefs.preferredDays}</span>
            </div>
          )}
          {prefs?.preferredTime && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" /> Time
              </span>
              <span className="font-semibold text-slate-800 text-right max-w-[120px]">
                {prefs.preferredTime}
              </span>
            </div>
          )}
        </div>
      </Section>

      {/* Tags */}
      {ck.tags.length > 0 && (
        <Section title="Tags" icon={<Tag className="w-3 h-3" />} defaultOpen={false}>
          <div className="flex flex-wrap gap-1.5">
            {ck.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        </Section>
      )}

      {/* AI Memory */}
      {ck.aiMemory.length > 0 && (
        <Section
          title="AI Memory"
          icon={<Sparkles className="w-3 h-3 text-violet-400" />}
          defaultOpen={false}
        >
          <div className="space-y-2.5">
            {ck.aiMemory.slice(0, 4).map((m, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-base leading-none mt-0.5">{m.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] text-slate-700 leading-snug">{m.fact}</p>
                </div>
                <span
                  className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                    m.confidence >= 80
                      ? "bg-emerald-100 text-emerald-700"
                      : m.confidence >= 65
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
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
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [selectedId, setSelectedId] = useState<string>(DEMO_CONVERSATIONS[0].id);
  const [replyText, setReplyText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<MessageStatus | "all">("all");
  const threadEndRef = useRef<HTMLDivElement>(null);

  const selected = conversations.find((c) => c.id === selectedId)!;

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, conversations]);

  // ── Actions ───────────────────────────────────────────────────────────────

  function approveDraft(convId: string) {
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== convId) return conv;
        const newMsgs = conv.messages.map((m) =>
          m.role === "ai_draft" && !m.approved
            ? { ...m, approved: true, timestamp: new Date().toISOString() }
            : m,
        );
        const nextStatus: MessageStatus =
          conv.status === "booking_requested" ? "booking_requested" : "ai_replied";
        return { ...conv, messages: newMsgs, status: nextStatus, updatedAt: new Date().toISOString() };
      }),
    );
  }

  function editDraftToReply(text: string) {
    setReplyText(text);
  }

  function sendReply(convId: string) {
    if (!replyText.trim()) return;
    const newMsg = {
      id: `msg-${Date.now()}`,
      role: "owner" as const,
      content: replyText.trim(),
      timestamp: new Date().toISOString(),
    };
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id !== convId
          ? conv
          : {
              ...conv,
              messages: [...conv.messages, newMsg],
              status: conv.status === "new" ? ("ai_replied" as MessageStatus) : conv.status,
              updatedAt: new Date().toISOString(),
            },
      ),
    );
    setReplyText("");
  }

  function markNeedsHuman(convId: string) {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id !== convId
          ? conv
          : { ...conv, status: "needs_human" as MessageStatus, updatedAt: new Date().toISOString() },
      ),
    );
  }

  function markBooked(convId: string) {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id !== convId
          ? conv
          : { ...conv, status: "booked" as MessageStatus, updatedAt: new Date().toISOString() },
      ),
    );
  }

  function claimConversation(convId: string) {
    setConversations((prev) =>
      prev.map((c) =>
        c.id !== convId
          ? c
          : { ...c, status: "ai_replied" as MessageStatus, updatedAt: new Date().toISOString() },
      ),
    );
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  const FILTER_TABS: { key: MessageStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    { key: "new", label: "New" },
    { key: "needs_human", label: "Needs Human" },
    { key: "booking_requested", label: "Booking" },
  ];

  const filteredConversations = conversations
    .filter((c) => {
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (searchQuery && !c.customerName.toLowerCase().includes(searchQuery.toLowerCase()))
        return false;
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

      {/* ═══════════════ LEFT — Conversation list (~25%) ═════════════════════ */}
      <div className="w-[300px] shrink-0 flex flex-col border-r border-slate-200 bg-white">

        {/* Header */}
        <div className="px-4 pt-4 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-slate-900">Conversations</h2>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
              {conversations.length}
            </span>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-700 placeholder:text-slate-400 transition"
            />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-0.5 px-3 py-2 border-b border-slate-100 bg-slate-50/60 overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.key !== "all"
                ? statusCounts[tab.key as keyof typeof statusCounts]
                : undefined;
            const active = filterStatus === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setFilterStatus(tab.key)}
                className={[
                  "px-2.5 py-1.5 text-[11px] font-semibold rounded-md shrink-0 transition-all",
                  active
                    ? "bg-white text-indigo-700 shadow-sm border border-slate-200"
                    : "text-slate-500 hover:text-slate-700 hover:bg-white/60",
                ].join(" ")}
              >
                {tab.label}
                {count !== undefined && count > 0 && (
                  <span className="ml-1.5 bg-indigo-600 text-white text-[9px] font-bold w-4 h-4 inline-flex items-center justify-center rounded-full">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-12 text-slate-400">
              <MessageSquare className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-[13px]">No conversations</p>
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <ConvItem
                key={conv.id}
                conv={conv}
                selected={selectedId === conv.id}
                onClick={() => setSelectedId(conv.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* ═══════════════ CENTRE — Thread (~50%) ══════════════════════════════ */}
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
                    {selected.messages.length} message{selected.messages.length !== 1 ? "s" : ""}
                    &nbsp;·&nbsp;Last activity {formatRelativeTime(selected.updatedAt)} ago
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                {selected.status === "booking_requested" && (
                  <Button
                    size="sm"
                    className="h-8 text-[12px] gap-1.5 bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                    onClick={() => markBooked(selected.id)}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Book Appointment
                  </Button>
                )}
                {selected.status === "booked" && (
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Booked
                  </div>
                )}
                {selected.status === "needs_human" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-[12px] gap-1.5"
                    onClick={() => claimConversation(selected.id)}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Claim Conversation
                  </Button>
                )}
                {selected.status !== "needs_human" && selected.status !== "booked" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-[12px] gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50 hover:border-amber-400"
                    onClick={() => markNeedsHuman(selected.id)}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Needs Human
                  </Button>
                )}
              </div>
            </div>

            {/* AI approval banner */}
            {pendingDraft && (
              <div className="px-6 py-2.5 bg-violet-50 border-b border-violet-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                  <p className="text-[12px] text-violet-800 font-medium">
                    AI has drafted a reply — review it in the thread below.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-700 gap-1"
                    onClick={() => approveDraft(selected.id)}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Approve & Send
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px] gap-1"
                    onClick={() => editDraftToReply(pendingDraft.content)}
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </Button>
                </div>
              </div>
            )}

            {/* Needs-human banner */}
            {selected.status === "needs_human" && !pendingDraft && (
              <div className="px-6 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <p className="text-[12px] text-amber-800 font-medium">
                  This conversation needs human attention. Reply directly or claim it to take ownership.
                </p>
              </div>
            )}

            {/* Message thread */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="max-w-2xl mx-auto">
                {selected.messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    customerName={selected.customerName}
                    onApproveDraft={() => approveDraft(selected.id)}
                    onEditDraft={editDraftToReply}
                  />
                ))}
                <div ref={threadEndRef} />
              </div>
            </div>

            {/* Reply composer */}
            <div className="bg-white border-t border-slate-200 px-6 py-4">
              <div className="max-w-2xl mx-auto">
                {/* Draft quick-action when editing */}
                {replyText && pendingDraft && (
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-[11px] text-slate-500">
                      Editing AI draft — or
                    </p>
                    <button
                      className="text-[11px] text-indigo-600 font-semibold hover:underline"
                      onClick={() => approveDraft(selected.id)}
                    >
                      approve original instead
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-300 transition-all">
                  <Textarea
                    placeholder="Write a reply…"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="w-full resize-none text-[13px] min-h-[80px] max-h-[160px] border-0 rounded-none focus:ring-0 focus-visible:ring-0 shadow-none px-4 pt-3 pb-2 text-slate-800 placeholder:text-slate-400"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        sendReply(selected.id);
                      }
                    }}
                  />
                  <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 bg-slate-50/50">
                    <p className="text-[11px] text-slate-400">⌘ + Enter to send</p>
                    <Button
                      size="sm"
                      className="h-8 text-[12px] gap-1.5 bg-indigo-600 hover:bg-indigo-700 px-4 shadow-sm disabled:opacity-40"
                      disabled={!replyText.trim()}
                      onClick={() => sendReply(selected.id)}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Reply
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

      {/* ═══════════════ RIGHT — Customer context (~25%) ═════════════════════ */}
      <div className="w-[260px] shrink-0 border-l border-slate-200 flex flex-col bg-white">
        <div className="px-4 py-3.5 border-b border-slate-100">
          <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">
            Customer Details
          </h3>
        </div>
        {selected ? (
          <CustomerContextPanel customerId={selected.customerId} />
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-center text-slate-400">
            <p className="text-[13px]">Select a conversation to see customer details</p>
          </div>
        )}
      </div>
    </div>
  );
}
