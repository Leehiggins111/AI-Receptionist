import { useState, useRef, useEffect, useMemo } from "react";
import {
  DEMO_CONVERSATIONS,
  STATUS_CONFIG,
  type Conversation,
  type MessageStatus,
} from "@/data/messages";
import { DEMO_CUSTOMERS, customerAvatarColor, BOOKING_PREFERENCES } from "@/data/customers";
import { DEMO_STAFF } from "@/data/staff";
import { DEMO_SERVICES } from "@/data/services";
import { DEMO_TIME_OFF } from "@/data/time-off";
import { DEMO_CUSTOMER_APPOINTMENTS, DEMO_CUSTOMER_MESSAGES } from "@/data/customers";
import { buildAiBrainContext, queryCustomerByName } from "@/lib/ai-brain";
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
  ChevronRight,
  MessageSquare,
  X,
  Users,
  Scissors,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { format, parseISO, differenceInMinutes, differenceInHours, isToday, isYesterday } from "date-fns";

// ─── Helpers ───────────────────────────────────────────────────────────────────

function formatRelativeTime(iso: string): string {
  const d = parseISO(iso);
  const now = new Date("2026-06-25T09:52:00Z");
  const mins  = differenceInMinutes(now, d);
  const hours = differenceInHours(now, d);
  if (mins < 1)  return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24 && isToday(d)) return `${hours}h ago`;
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mmaaa")}`;
  return format(d, "d MMM, h:mmaaa");
}

function avatarBg(name: string): string {
  const colors = ["#3B82F6","#8B5CF6","#EC4899","#10B981","#F97316","#14B8A6","#6366F1","#EF4444"];
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % colors.length;
  return colors[h];
}

function initials(name: string): string {
  return name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

// ─── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: MessageStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1 h-1 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ─── Conversation list item ────────────────────────────────────────────────────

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
  const preview = last?.content.replace(/\n/g, " ").slice(0, 62) + (last?.content.length > 62 ? "…" : "");
  const bg = avatarBg(conv.customerName);

  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3.5 border-b border-slate-100 hover:bg-white transition-colors ${selected ? "bg-white border-l-2 border-l-blue-500" : "border-l-2 border-l-transparent"}`}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
          style={{ backgroundColor: bg }}
        >
          {initials(conv.customerName)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1">
            <p className="text-sm font-semibold text-slate-800 truncate">{conv.customerName}</p>
            <span className="text-[10px] text-slate-400 shrink-0">{formatRelativeTime(conv.updatedAt)}</span>
          </div>
          <p className="text-xs text-slate-500 leading-snug truncate mb-1.5">{preview}</p>
          <StatusBadge status={conv.status} />
        </div>
      </div>
    </button>
  );
}

// ─── Message bubble ────────────────────────────────────────────────────────────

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
  if (message.role === "owner" || (message.role === "ai_draft" && message.approved)) {
    const isApprovedAi = message.role === "ai_draft" && message.approved;
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[72%]">
          {isApprovedAi && (
            <p className="text-[10px] text-purple-500 font-medium text-right mb-1 flex items-center justify-end gap-1">
              <Sparkles className="w-3 h-3" /> Sent via AI
            </p>
          )}
          <div className="bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm text-sm leading-relaxed whitespace-pre-wrap">
            {message.content}
          </div>
          <p className="text-[10px] text-slate-400 text-right mt-1">
            {formatRelativeTime(message.timestamp)}
          </p>
        </div>
      </div>
    );
  }

  if (message.role === "ai_draft") {
    return (
      <div className="flex gap-2 mb-4">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="max-w-[72%]">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wide">AI Draft</span>
            <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">Awaiting Approval</span>
          </div>
          <div className="bg-purple-50 border border-purple-200 border-dashed px-4 py-3 rounded-2xl rounded-tl-sm text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
            {message.content}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Button
              size="sm"
              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 gap-1.5"
              onClick={onApproveDraft}
            >
              <CheckCircle2 className="w-3 h-3" />
              Approve & Send
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1.5"
              onClick={() => onEditDraft(message.content)}
            >
              <Pencil className="w-3 h-3" />
              Edit
            </Button>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {formatRelativeTime(message.timestamp)}
          </p>
        </div>
      </div>
    );
  }

  // customer message
  return (
    <div className="flex gap-2 mb-4">
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-1"
        style={{ backgroundColor: avatarBg(customerName) }}
      >
        {initials(customerName)}
      </div>
      <div className="max-w-[72%]">
        <div className="bg-slate-100 text-slate-800 px-4 py-3 rounded-2xl rounded-tl-sm text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
        <p className="text-[10px] text-slate-400 mt-1">
          {formatRelativeTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}

// ─── Customer context panel ────────────────────────────────────────────────────

function CustomerContextPanel({ customerId }: { customerId: number }) {
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { records: timeOffRecords } = useTimeOff();

  const today = useMemo(() => new Date("2026-06-25"), []);

  const brain = useMemo(() => buildAiBrainContext(
    DEMO_CUSTOMERS,
    DEMO_CUSTOMER_APPOINTMENTS,
    DEMO_CUSTOMER_MESSAGES,
    staff.length > 0 ? staff : DEMO_STAFF,
    DEMO_SERVICES,
    timeOffRecords.length > 0 ? timeOffRecords : DEMO_TIME_OFF,
    rotas,
    today,
  ), [staff, timeOffRecords, rotas, today]);

  const customer = DEMO_CUSTOMERS.find(c => c.id === customerId);
  const ck = brain.customers.find(c => c.id === customerId);
  const prefs = BOOKING_PREFERENCES[customerId];

  if (!customer || !ck) return null;

  const tierColors: Record<string, string> = {
    "Excellent": "bg-emerald-100 text-emerald-700",
    "Good":      "bg-blue-100 text-blue-700",
    "Average":   "bg-amber-100 text-amber-700",
    "At Risk":   "bg-red-100 text-red-700",
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Identity */}
      <div>
        <div className="flex items-center gap-3 mb-3">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ backgroundColor: avatarBg(customer.name) }}
          >
            {initials(customer.name)}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-slate-900">{customer.name}</p>
              {customer.status === "vip" && <Star className="w-3.5 h-3.5 text-amber-500" />}
            </div>
            <p className="text-xs text-slate-500 capitalize">{customer.status} customer</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {customer.phone}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className={`px-2 py-0.5 rounded-full font-medium text-[10px] ${tierColors[ck.healthTier] ?? "bg-slate-100 text-slate-600"}`}>
              {ck.healthTier} health
            </span>
            <span className="text-slate-500">Score: {ck.healthScore}/100</span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100" />

      {/* Quick facts */}
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Booking Info</p>
        <div className="space-y-2">
          {ck.preferredStylist && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                Preferred stylist
              </span>
              <span className="font-medium text-slate-800">{ck.preferredStylist}</span>
            </div>
          )}
          {ck.preferredService && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-slate-400" />
                Preferred service
              </span>
              <span className="font-medium text-slate-800">{ck.preferredService}</span>
            </div>
          )}
          {prefs?.preferredDays && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                Preferred day
              </span>
              <span className="font-medium text-slate-800">{prefs.preferredDays}</span>
            </div>
          )}
          {prefs?.preferredTime && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Preferred time
              </span>
              <span className="font-medium text-slate-800 text-right max-w-[120px]">{prefs.preferredTime}</span>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-slate-100" />

      {/* Appointment summary */}
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Appointments</p>
        <div className="space-y-2 text-xs">
          {ck.nextAppointmentDate ? (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-2.5">
              <p className="font-semibold text-blue-800 mb-0.5">Next: {ck.nextAppointmentDate}</p>
              <p className="text-blue-600">{ck.nextAppointmentService} · with {ck.nextAppointmentStaff}</p>
            </div>
          ) : (
            <p className="text-slate-400 italic">No upcoming appointment</p>
          )}
          {ck.lastVisitDate && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Last visit</span>
              <span className="font-medium text-slate-700">
                {ck.lastVisitDate}
                {ck.weeksSinceLastVisit !== null && (
                  <span className={`ml-1 ${ck.weeksSinceLastVisit >= 8 ? "text-amber-600" : "text-slate-400"}`}>
                    ({ck.weeksSinceLastVisit}w ago)
                  </span>
                )}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Total visits</span>
            <span className="font-medium text-slate-700">{ck.totalVisits}</span>
          </div>
        </div>
      </div>

      {/* Patch test warning */}
      {ck.patchTestStatus.toLowerCase().includes("required") && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            Patch Test Required
          </p>
          <p className="text-[11px] text-red-600">{ck.patchTestStatus}</p>
        </div>
      )}

      <div className="border-t border-slate-100" />

      {/* Tags */}
      {ck.tags.length > 0 && (
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1">
            <Tag className="w-3 h-3" /> Tags
          </p>
          <div className="flex flex-wrap gap-1">
            {ck.tags.map(tag => (
              <span key={tag} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-slate-100" />

      {/* AI memory highlights */}
      {ck.aiMemory.length > 0 && (
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-purple-400" /> AI Memory
          </p>
          <div className="space-y-1.5">
            {ck.aiMemory.slice(0, 4).map((m, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <span>{m.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-slate-700 leading-snug">{m.fact}</p>
                </div>
                <span className={`shrink-0 text-[9px] font-bold px-1 py-0.5 rounded ${
                  m.confidence >= 80 ? "bg-emerald-100 text-emerald-700" :
                  m.confidence >= 65 ? "bg-blue-100 text-blue-700" :
                  "bg-slate-100 text-slate-500"
                }`}>
                  {m.confidence}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deposit required flag */}
      {ck.depositRequired && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <p className="text-xs font-semibold text-amber-700">⚠️ Deposit required on all bookings</p>
        </div>
      )}
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [selectedId, setSelectedId] = useState<string>(DEMO_CONVERSATIONS[0].id);
  const [replyText, setReplyText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<MessageStatus | "all">("all");
  const threadEndRef = useRef<HTMLDivElement>(null);

  const selected = conversations.find(c => c.id === selectedId)!;

  // Scroll to bottom of thread when conversation changes or messages added
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, conversations]);

  // ── Actions ──────────────────────────────────────────────────────────────────

  function approveDraft(convId: string) {
    setConversations(prev => prev.map(conv => {
      if (conv.id !== convId) return conv;
      const newMsgs = conv.messages.map(m =>
        m.role === "ai_draft" && !m.approved
          ? { ...m, approved: true, timestamp: new Date().toISOString() }
          : m,
      );
      const nextStatus: MessageStatus =
        conv.status === "booking_requested" ? "booking_requested" : "ai_replied";
      return { ...conv, messages: newMsgs, status: nextStatus, updatedAt: new Date().toISOString() };
    }));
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
    setConversations(prev => prev.map(conv =>
      conv.id !== convId ? conv : {
        ...conv,
        messages: [...conv.messages, newMsg],
        status: conv.status === "new" ? "ai_replied" : conv.status,
        updatedAt: new Date().toISOString(),
      },
    ));
    setReplyText("");
  }

  function markNeedsHuman(convId: string) {
    setConversations(prev => prev.map(conv =>
      conv.id !== convId ? conv : { ...conv, status: "needs_human", updatedAt: new Date().toISOString() },
    ));
  }

  function markBooked(convId: string) {
    setConversations(prev => prev.map(conv =>
      conv.id !== convId ? conv : { ...conv, status: "booked", updatedAt: new Date().toISOString() },
    ));
  }

  // ── Filters ──────────────────────────────────────────────────────────────────

  const FILTER_TABS: { key: MessageStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    { key: "new", label: "New" },
    { key: "needs_human", label: "Needs Human" },
    { key: "booking_requested", label: "Booking" },
  ];

  const filteredConversations = conversations
    .filter(c => {
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (searchQuery && !c.customerName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const statusCounts = {
    new:               conversations.filter(c => c.status === "new").length,
    needs_human:       conversations.filter(c => c.status === "needs_human").length,
    booking_requested: conversations.filter(c => c.status === "booking_requested").length,
  };

  // ── Derived ──────────────────────────────────────────────────────────────────

  const pendingDraft = selected?.messages.find(m => m.role === "ai_draft" && !m.approved);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="h-full flex overflow-hidden">
      {/* ── Left: conversation list ─────────────────────────────────────────── */}
      <div className="w-80 border-r border-slate-200 flex flex-col bg-slate-50">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-slate-500" />
              <h2 className="font-semibold text-slate-800">AI Inbox</h2>
            </div>
            <span className="text-xs text-slate-500">{conversations.length} conversations</span>
          </div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search customers…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-slate-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex border-b border-slate-200 bg-white overflow-x-auto">
          {FILTER_TABS.map(tab => {
            const count = tab.key !== "all" ? statusCounts[tab.key as keyof typeof statusCounts] : undefined;
            return (
              <button
                key={tab.key}
                onClick={() => setFilterStatus(tab.key)}
                className={`px-3 py-2 text-[11px] font-semibold shrink-0 border-b-2 transition-colors ${
                  filterStatus === tab.key
                    ? "border-blue-500 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab.label}
                {count !== undefined && count > 0 && (
                  <span className="ml-1 bg-red-500 text-white text-[9px] font-bold w-4 h-4 inline-flex items-center justify-center rounded-full">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No conversations</p>
            </div>
          ) : (
            filteredConversations.map(conv => (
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

      {/* ── Center: message thread ──────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        {selected ? (
          <>
            {/* Thread header */}
            <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: avatarBg(selected.customerName) }}
                >
                  {initials(selected.customerName)}
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{selected.customerName}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <StatusBadge status={selected.status} />
                    <span className="text-[10px] text-slate-400">
                      {selected.messages.length} message{selected.messages.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              </div>
              {/* Header action buttons */}
              <div className="flex items-center gap-2">
                {selected.status === "booking_requested" && (
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => markBooked(selected.id)}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Book Appointment
                  </Button>
                )}
                {selected.status === "booked" && (
                  <Badge className="bg-emerald-100 text-emerald-700 text-xs gap-1.5 px-2.5">
                    <CheckCircle2 className="w-3 h-3" />
                    Booked
                  </Badge>
                )}
                {selected.status !== "needs_human" && selected.status !== "booked" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50"
                    onClick={() => markNeedsHuman(selected.id)}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Needs Human
                  </Button>
                )}
                {selected.status === "needs_human" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => {
                      setConversations(prev => prev.map(c =>
                        c.id !== selected.id ? c : { ...c, status: "ai_replied" as MessageStatus }
                      ));
                    }}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Claim Conversation
                  </Button>
                )}
              </div>
            </div>

            {/* Message thread */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {/* AI context banner when there's a pending draft */}
              {pendingDraft && (
                <div className="mb-4 px-3 py-2 bg-purple-50 border border-purple-200 rounded-lg flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <p className="text-xs text-purple-700">
                    The AI has drafted a reply for your review. Approve it to send, or edit it first.
                  </p>
                </div>
              )}

              {/* Needs human banner */}
              {selected.status === "needs_human" && !pendingDraft && (
                <div className="mb-4 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-700">
                    This conversation needs human attention. Reply directly or claim it to take ownership.
                  </p>
                </div>
              )}

              {selected.messages.map(msg => (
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

            {/* Reply area */}
            <div className="border-t border-slate-200 p-4 bg-white">
              {/* Quick approve banner when draft exists */}
              {pendingDraft && (
                <div className="flex items-center gap-2 mb-3">
                  <Button
                    size="sm"
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => approveDraft(selected.id)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve AI Reply
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => editDraftToReply(pendingDraft.content)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Draft
                  </Button>
                  <span className="text-xs text-slate-400">or compose a custom reply below</span>
                </div>
              )}

              <div className="flex gap-3 items-end">
                <Textarea
                  placeholder="Type a reply…"
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  className="flex-1 resize-none text-sm min-h-[80px] max-h-[160px]"
                  onKeyDown={e => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      sendReply(selected.id);
                    }
                  }}
                />
                <div className="flex flex-col gap-2">
                  <Button
                    size="sm"
                    className="gap-1.5 self-end"
                    disabled={!replyText.trim()}
                    onClick={() => sendReply(selected.id)}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </Button>
                  {selected.status === "booking_requested" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                      onClick={() => markBooked(selected.id)}
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      Book
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">⌘ + Enter to send</p>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Select a conversation</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Right: customer context panel ──────────────────────────────────── */}
      <div className="w-72 border-l border-slate-200 flex flex-col bg-slate-50">
        <div className="px-4 py-3 border-b border-slate-200 bg-white">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
            <ChevronRight className="w-3 h-3" /> Customer Context
          </p>
        </div>
        {selected ? (
          <CustomerContextPanel customerId={selected.customerId} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400 p-4 text-center">
            <p className="text-sm">Select a conversation to see customer details</p>
          </div>
        )}
      </div>
    </div>
  );
}
