import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/layout/page-container";
import { useLocation } from "wouter";
import {
  CalendarCheck,
  PoundSterling,
  Clock,
  Users,
  MessageSquare,
  Bot,
  CheckCircle2,
  CalendarX,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Timer,
  PhoneCall,
  Pencil,
  XCircle,
} from "lucide-react";
import { format } from "date-fns";

// ─── Mock data ────────────────────────────────────────────────────────────────
// Replace with real context/API data in Phase 2.

const TODAY = format(new Date(), "EEEE d MMMM yyyy");

// Free slots are listed separately so each can be individually clickable.
const FREE_SLOTS = ["2:00 pm", "3:30 pm", "4:30 pm"];

interface GlanceItem {
  label: string;
  value: string;
  sub: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
  /** Wouter path to navigate to on click. null = no page exists yet (see TODO). */
  href: string | null;
}

const GLANCE: GlanceItem[] = [
  {
    label: "Today's Appointments",
    value: "7",
    sub: "Next: Sarah @ 11:00",
    icon: CalendarCheck,
    color: "text-blue-600",
    bg: "bg-blue-50",
    border: "border-blue-100",
    href: "/calendar",
  },
  {
    label: "Revenue Booked Today",
    value: "£485",
    sub: "↑ £60 vs yesterday",
    icon: PoundSterling,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-100",
    // TODO: Revenue breakdown page does not exist yet.
    href: null,
  },
  {
    label: "Free Slots Today",
    value: `${FREE_SLOTS.length}`,
    sub: FREE_SLOTS.join(" · "),
    icon: Clock,
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-100",
    href: "/calendar",
  },
  {
    label: "Staff Working Today",
    value: "3 / 3",
    sub: "Sarah · Samantha · Chloe",
    icon: Users,
    color: "text-purple-600",
    bg: "bg-purple-50",
    border: "border-purple-100",
    href: "/rota",
  },
];

interface AttentionItem {
  id: number;
  label: string;
  detail: string;
  count: number;
  icon: React.ElementType;
  urgency: "red" | "amber";
  href: string;
}

const ATTENTION_ITEMS: AttentionItem[] = [
  {
    id: 1,
    label: "Unread Messages",
    detail: "2 customer enquiries waiting",
    count: 2,
    icon: MessageSquare,
    urgency: "amber",
    href: "/messages",
  },
  {
    id: 2,
    label: "AI Approvals Needed",
    detail: "1 booking request needs your sign-off",
    count: 1,
    icon: Bot,
    urgency: "red",
    href: "/brain",
  },
  {
    id: 3,
    label: "Unconfirmed Appointments",
    detail: "1 appointment awaiting customer confirmation",
    count: 1,
    icon: CalendarX,
    urgency: "amber",
    href: "/calendar",
  },
  {
    id: 4,
    label: "Rota Not Confirmed",
    detail: "Next week's rota is still a draft — AI cannot book",
    count: 1,
    icon: ShieldAlert,
    urgency: "red",
    href: "/rota",
  },
];

interface AiSummaryItem {
  label: string;
  value: string;
  sub: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  href: string;
}

const AI_SUMMARY: AiSummaryItem[] = [
  {
    label: "Conversations Handled",
    value: "8",
    sub: "today",
    icon: MessageSquare,
    color: "text-indigo-600",
    bg: "bg-indigo-50",
    href: "/brain",
  },
  {
    label: "Bookings Made by AI",
    value: "4",
    sub: "confirmed automatically",
    icon: Sparkles,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    href: "/brain",
  },
  {
    label: "Time Saved",
    value: "~2.5 hrs",
    sub: "vs manual handling",
    icon: Timer,
    color: "text-blue-600",
    bg: "bg-blue-50",
    // TODO: AI activity report sub-view does not exist yet.
    href: "/brain",
  },
  {
    label: "Revenue via AI",
    value: "£260",
    sub: "4 bookings auto-confirmed",
    icon: TrendingUp,
    color: "text-purple-600",
    bg: "bg-purple-50",
    // TODO: Revenue page filtered to AI bookings does not exist yet.
    href: "/brain",
  },
];

type ActivityType = "booking" | "message" | "cancellation" | "ai" | "call" | "note";

interface ActivityItem {
  id: number;
  type: ActivityType;
  title: string;
  detail: string;
  time: string;
}

const ACTIVITY: ActivityItem[] = [
  {
    id: 1,
    type: "booking",
    title: "New booking confirmed",
    detail: "Emma Thompson — Balayage @ 2:00 pm",
    time: "9 mins ago",
  },
  {
    id: 2,
    type: "ai",
    title: "AI handled enquiry",
    detail: "Answered pricing question for Cut & Blow Dry",
    time: "22 mins ago",
  },
  {
    id: 3,
    type: "message",
    title: "New message received",
    detail: "James K. asked about availability Saturday",
    time: "41 mins ago",
  },
  {
    id: 4,
    type: "booking",
    title: "Appointment rescheduled",
    detail: "Sophie L. moved from 1:00 pm → 3:30 pm",
    time: "1 hr ago",
  },
  {
    id: 5,
    type: "call",
    title: "Missed call logged",
    detail: "+44 7700 900123 — no voicemail left",
    time: "1 hr 15 mins ago",
    // TODO: Call log page does not exist yet — no navigation added.
  },
  {
    id: 6,
    type: "ai",
    title: "AI booked appointment",
    detail: "Chloe confirmed Kids Cut for Mia R. @ 10:00 am",
    time: "2 hrs ago",
  },
  {
    id: 7,
    type: "cancellation",
    title: "Appointment cancelled",
    detail: "Mark D. cancelled Full Colour — slot now free",
    time: "2 hrs 30 mins ago",
  },
  {
    id: 8,
    type: "note",
    title: "Staff note added",
    detail: "Samantha flagged product stock low — Olaplex",
    time: "3 hrs ago",
  },
];

// ─── Icon / colour maps ───────────────────────────────────────────────────────

const ACTIVITY_CFG: Record<ActivityType, { icon: React.ElementType; color: string; bg: string; href: string | null }> = {
  booking:      { icon: CalendarCheck, color: "text-emerald-600", bg: "bg-emerald-50", href: "/calendar" },
  message:      { icon: MessageSquare, color: "text-blue-600",    bg: "bg-blue-50",    href: "/messages" },
  cancellation: { icon: XCircle,       color: "text-red-500",     bg: "bg-red-50",     href: "/calendar" },
  ai:           { icon: Sparkles,      color: "text-indigo-600",  bg: "bg-indigo-50",  href: "/brain"    },
  call:         { icon: PhoneCall,     color: "text-amber-600",   bg: "bg-amber-50",   href: null        }, // TODO: no call log page yet
  note:         { icon: Pencil,        color: "text-gray-500",    bg: "bg-gray-100",   href: "/staff"    },
};

const URGENCY_CFG = {
  red:   { badge: "bg-red-100 text-red-700 border-red-200",       dot: "bg-red-500",   row: "border-l-red-400"   },
  amber: { badge: "bg-amber-100 text-amber-700 border-amber-200", dot: "bg-amber-500", row: "border-l-amber-400" },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [, setLocation] = useLocation();

  const navigate = (href: string | null) => {
    if (href) setLocation(href);
  };

  return (
    <PageContainer>
      <div className="space-y-8">

        {/* ── Page header ─────────────────────────────────────────────────── */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">{TODAY}</p>
        </div>

        {/* ── Section 1: Today at a Glance ────────────────────────────────── */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Today at a Glance
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GLANCE.map((item) => {
              const Icon = item.icon;
              const isFreeSlotsCard = item.label === "Free Slots Today";

              // Free Slots card has per-slot clickable chips; the card header
              // still navigates to /calendar when clicked.
              if (isFreeSlotsCard) {
                return (
                  <Card
                    key={item.label}
                    className={`border ${item.border} shadow-sm transition-shadow hover:shadow-md`}
                  >
                    <CardContent className="pt-5 pb-4 px-5">
                      <div
                        className="flex items-start justify-between mb-3 cursor-pointer"
                        onClick={() => navigate(item.href)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === "Enter" && navigate(item.href)}
                        aria-label="View calendar"
                      >
                        <p className="text-xs font-medium text-muted-foreground leading-tight">
                          {item.label}
                        </p>
                        <span className={`rounded-lg p-1.5 ${item.bg}`}>
                          <Icon className={`h-4 w-4 ${item.color}`} />
                        </span>
                      </div>
                      <p
                        className={`text-2xl font-bold ${item.color} cursor-pointer`}
                        onClick={() => navigate(item.href)}
                      >
                        {item.value}
                      </p>
                      {/* Individual slot chips */}
                      {FREE_SLOTS.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {FREE_SLOTS.map((slot) => (
                            <button
                              key={slot}
                              onClick={() => navigate("/calendar")}
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${item.border} ${item.bg} ${item.color} cursor-pointer hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-amber-400`}
                              aria-label={`Book ${slot} slot`}
                            >
                              {slot}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground mt-1">No free slots today</p>
                      )}
                    </CardContent>
                  </Card>
                );
              }

              // Revenue card: no page yet — not clickable, greyed hint
              if (!item.href) {
                return (
                  <Card
                    key={item.label}
                    className={`border ${item.border} shadow-sm`}
                    title="Revenue breakdown page coming soon"
                  >
                    <CardContent className="pt-5 pb-4 px-5">
                      <div className="flex items-start justify-between mb-3">
                        <p className="text-xs font-medium text-muted-foreground leading-tight">
                          {item.label}
                        </p>
                        <span className={`rounded-lg p-1.5 ${item.bg}`}>
                          <Icon className={`h-4 w-4 ${item.color}`} />
                        </span>
                      </div>
                      <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">{item.sub}</p>
                    </CardContent>
                  </Card>
                );
              }

              // Standard clickable glance card
              return (
                <Card
                  key={item.label}
                  className={`border ${item.border} shadow-sm cursor-pointer transition-shadow hover:shadow-md`}
                  onClick={() => navigate(item.href)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && navigate(item.href)}
                  aria-label={`View ${item.label.toLowerCase()}`}
                >
                  <CardContent className="pt-5 pb-4 px-5">
                    <div className="flex items-start justify-between mb-3">
                      <p className="text-xs font-medium text-muted-foreground leading-tight">
                        {item.label}
                      </p>
                      <span className={`rounded-lg p-1.5 ${item.bg}`}>
                        <Icon className={`h-4 w-4 ${item.color}`} />
                      </span>
                    </div>
                    <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">{item.sub}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* ── Sections 2 + 3: side-by-side on large screens ───────────────── */}
        <div className="grid gap-6 lg:grid-cols-2">

          {/* ── Section 2: Needs Attention ──────────────────────────────── */}
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Needs Attention
            </h2>
            <Card className="shadow-sm border">
              <CardContent className="p-0 divide-y divide-border">
                {ATTENTION_ITEMS.length === 0 ? (
                  <div className="flex items-center gap-3 px-5 py-5 text-sm text-emerald-700">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    All clear — nothing needs your attention right now.
                  </div>
                ) : (
                  ATTENTION_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const cfg = URGENCY_CFG[item.urgency];
                    return (
                      <div
                        key={item.id}
                        onClick={() => navigate(item.href)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === "Enter" && navigate(item.href)}
                        aria-label={`Go to ${item.label}`}
                        className={`flex items-center gap-4 px-5 py-4 border-l-4 ${cfg.row} cursor-pointer hover:bg-accent/50 transition-colors focus:outline-none focus:bg-accent/50`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium leading-tight">{item.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.detail}</p>
                        </div>
                        <Badge className={`text-[11px] border shrink-0 ${cfg.badge}`}>
                          {item.count}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </section>

          {/* ── Section 3: AI Receptionist Summary ──────────────────────── */}
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              AI Receptionist — Today
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {AI_SUMMARY.map((item) => {
                const Icon = item.icon;
                return (
                  <Card
                    key={item.label}
                    className="shadow-sm border cursor-pointer transition-shadow hover:shadow-md"
                    onClick={() => navigate(item.href)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && navigate(item.href)}
                    aria-label={`View ${item.label.toLowerCase()}`}
                  >
                    <CardContent className="pt-4 pb-3 px-4">
                      <div className={`inline-flex rounded-lg p-1.5 mb-2 ${item.bg}`}>
                        <Icon className={`h-4 w-4 ${item.color}`} />
                      </div>
                      <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
                      <p className="text-[11px] font-medium text-foreground mt-0.5 leading-tight">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{item.sub}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>

        {/* ── Section 4: Recent Activity ───────────────────────────────────── */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Recent Activity
          </h2>
          <Card className="shadow-sm border">
            <CardContent className="p-0 divide-y divide-border">
              {ACTIVITY.length === 0 ? (
                <div className="flex items-center gap-3 px-5 py-5 text-sm text-muted-foreground">
                  No recent activity to show.
                </div>
              ) : (
                ACTIVITY.map((item, idx) => {
                  const cfg = ACTIVITY_CFG[item.type];
                  const Icon = cfg.icon;
                  const isClickable = cfg.href !== null;
                  return (
                    <div
                      key={item.id}
                      onClick={() => navigate(cfg.href)}
                      role={isClickable ? "button" : undefined}
                      tabIndex={isClickable ? 0 : undefined}
                      onKeyDown={isClickable ? (e) => e.key === "Enter" && navigate(cfg.href) : undefined}
                      aria-label={isClickable ? item.title : undefined}
                      className={`flex items-start gap-4 px-5 py-3.5 transition-colors ${
                        isClickable
                          ? "cursor-pointer hover:bg-accent/50 focus:outline-none focus:bg-accent/50"
                          : ""
                      }`}
                    >
                      {/* Timeline dot + line */}
                      <div className="flex flex-col items-center shrink-0 pt-0.5">
                        <span className={`rounded-full p-1.5 ${cfg.bg}`}>
                          <Icon className={`h-3.5 w-3.5 ${cfg.color}`} />
                        </span>
                        {idx < ACTIVITY.length - 1 && (
                          <span className="w-px flex-1 bg-border mt-1 min-h-[12px]" />
                        )}
                      </div>
                      {/* Content */}
                      <div className="flex-1 min-w-0 pb-0.5">
                        <p className="text-sm font-medium leading-tight">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>
                      </div>
                      {/* Time */}
                      <p className="text-[11px] text-muted-foreground shrink-0 pt-0.5 whitespace-nowrap">
                        {item.time}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </section>

      </div>
    </PageContainer>
  );
}
