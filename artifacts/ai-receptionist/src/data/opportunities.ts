import {
  Clock, Gift, ShieldAlert, RefreshCw, CalendarOff,
  TrendingUp, Star, UserCheck, Palette,
  type LucideIcon,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OpportunityPriority = "high" | "medium" | "low";

export type OpportunityType =
  | "lapsed-booking"
  | "birthday"
  | "patch-test"
  | "rebook-reminder"
  | "cancellation-gap"
  | "booking-pattern"
  | "loyalty-milestone"
  | "first-follow-up"
  | "colour-due";

export interface Opportunity {
  id: string;
  priority: OpportunityPriority;
  type: OpportunityType;
  customerId?: number;
  customerName: string;
  customerInitials: string;
  avatarColor: string;
  reason: string;
  suggestedAction: string;
  actionLabel: string;
  secondaryActionLabel?: string;
  timeContext: string;
  aiReady: boolean;
}

// ─── Config ───────────────────────────────────────────────────────────────────

export const PRIORITY_CONFIG: Record<OpportunityPriority, {
  label: string;
  dot: string;
  pill: string;
  bar: string;
  headerBg: string;
}> = {
  high:   { label: "High",   dot: "bg-red-500",   pill: "bg-red-100 text-red-700 border-red-200",    bar: "bg-red-500",   headerBg: "bg-red-50/60" },
  medium: { label: "Medium", dot: "bg-amber-500", pill: "bg-amber-100 text-amber-700 border-amber-200", bar: "bg-amber-500", headerBg: "bg-amber-50/60" },
  low:    { label: "Low",    dot: "bg-blue-500",  pill: "bg-blue-100 text-blue-700 border-blue-200",  bar: "bg-blue-500",  headerBg: "bg-blue-50/60" },
};

export const TYPE_CONFIG: Record<OpportunityType, {
  label: string;
  icon: LucideIcon;
  classes: string;
}> = {
  "lapsed-booking":   { label: "Lapsed Booking",       icon: Clock,       classes: "text-red-700 bg-red-100" },
  "birthday":         { label: "Birthday",              icon: Gift,        classes: "text-pink-700 bg-pink-100" },
  "patch-test":       { label: "Patch Test Due",        icon: ShieldAlert, classes: "text-yellow-700 bg-yellow-100" },
  "rebook-reminder":  { label: "Rebook Reminder",       icon: RefreshCw,   classes: "text-blue-700 bg-blue-100" },
  "cancellation-gap": { label: "Cancellation Gap",      icon: CalendarOff, classes: "text-orange-700 bg-orange-100" },
  "booking-pattern":  { label: "Booking Pattern",       icon: TrendingUp,  classes: "text-violet-700 bg-violet-100" },
  "loyalty-milestone":{ label: "Loyalty Milestone",     icon: Star,        classes: "text-amber-700 bg-amber-100" },
  "first-follow-up":  { label: "First Visit Follow-up", icon: UserCheck,   classes: "text-emerald-700 bg-emerald-100" },
  "colour-due":       { label: "Colour Due",            icon: Palette,     classes: "text-violet-700 bg-violet-100" },
};

// ─── Demo data ────────────────────────────────────────────────────────────────

export const DEMO_OPPORTUNITIES: Opportunity[] = [
  {
    id: "opp-1",
    priority: "high",
    type: "lapsed-booking",
    customerId: 5,
    customerName: "Ava Davis",
    customerInitials: "AD",
    avatarColor: "#6B7280",
    reason: "Ava has not booked for 23 weeks. She was previously an active client visiting every 10–11 weeks with Chloe.",
    suggestedAction: "Send a personal win-back message with a returning-client offer to secure a booking.",
    actionLabel: "Send Message",
    secondaryActionLabel: "Book Appointment",
    timeContext: "23 weeks ago",
    aiReady: true,
  },
  {
    id: "opp-2",
    priority: "high",
    type: "cancellation-gap",
    customerId: undefined,
    customerName: "Sarah · Stylist",
    customerInitials: "SJ",
    avatarColor: "#3B82F6",
    reason: "Sarah has a 90-minute cancellation gap tomorrow at 14:00. This slot could be offered to a suitable waiting client.",
    suggestedAction: "Contact regular clients who usually book with Sarah — or post to the waitlist — to fill the slot.",
    actionLabel: "Find Client",
    secondaryActionLabel: "Post Waitlist",
    timeContext: "Tomorrow 14:00",
    aiReady: true,
  },
  {
    id: "opp-3",
    priority: "high",
    type: "first-follow-up",
    customerId: 3,
    customerName: "Chloe Roberts",
    customerInitials: "CR",
    avatarColor: "#8B5CF6",
    reason: "Chloe had her first appointment today and has not yet rebooked. First-visit clients who rebook within 7 days show 3× higher retention.",
    suggestedAction: "Send a warm follow-up message today and offer a rebooking incentive to secure her return.",
    actionLabel: "Send Follow-up",
    secondaryActionLabel: "Book Appointment",
    timeContext: "Today",
    aiReady: true,
  },
  {
    id: "opp-4",
    priority: "medium",
    type: "patch-test",
    customerId: 1,
    customerName: "Jessica Miller",
    customerInitials: "JM",
    avatarColor: "#F59E0B",
    reason: "Jessica is a regular colour client. Her patch test record is over 6 months old and should be renewed before her next colour service.",
    suggestedAction: "Book a 15-minute patch test appointment before her upcoming colour booking.",
    actionLabel: "Book Patch Test",
    timeContext: "Due soon",
    aiReady: false,
  },
  {
    id: "opp-5",
    priority: "medium",
    type: "booking-pattern",
    customerId: 4,
    customerName: "Nina Wilson",
    customerInitials: "NW",
    avatarColor: "#EC4899",
    reason: "Nina books her Balayage every 7 weeks on average. Her last appointment was 4 weeks ago — she'll likely be ready to book within the next 2–3 weeks.",
    suggestedAction: "Reach out proactively now to secure her slot before the diary fills up.",
    actionLabel: "Book Appointment",
    secondaryActionLabel: "Send Reminder",
    timeContext: "Due in ~3 weeks",
    aiReady: true,
  },
  {
    id: "opp-6",
    priority: "medium",
    type: "colour-due",
    customerId: 2,
    customerName: "Priya Khan",
    customerInitials: "PK",
    avatarColor: "#10B981",
    reason: "Priya follows a consistent 7-week Balayage schedule. Based on her last visit, her colour is approaching the point where roots will become visible.",
    suggestedAction: "Pre-book Priya's next Balayage to maintain her colour schedule and avoid gaps.",
    actionLabel: "Book Appointment",
    timeContext: "Due in ~4 weeks",
    aiReady: false,
  },
  {
    id: "opp-7",
    priority: "low",
    type: "loyalty-milestone",
    customerId: 2,
    customerName: "Priya Khan",
    customerInitials: "PK",
    avatarColor: "#10B981",
    reason: "Priya is 2 visits away from reaching Silver loyalty tier. A timely nudge could encourage her to book sooner than usual.",
    suggestedAction: "Send a loyalty progress update showing how close she is to unlocking her Silver reward.",
    actionLabel: "Send Message",
    timeContext: "2 visits away",
    aiReady: true,
  },
  {
    id: "opp-8",
    priority: "low",
    type: "birthday",
    customerId: 1,
    customerName: "Jessica Miller",
    customerInitials: "JM",
    avatarColor: "#F59E0B",
    reason: "Jessica's birthday is next month. A personalised birthday offer is a strong driver of loyalty and often converts into a same-month booking.",
    suggestedAction: "Send a birthday greeting with a complimentary treatment or exclusive seasonal offer.",
    actionLabel: "Send Birthday Offer",
    timeContext: "Next month",
    aiReady: true,
  },
];
