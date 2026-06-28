// ─── Types ────────────────────────────────────────────────────────────────────

export type MessageStatus =
  | "new"
  | "ai_replied"
  | "needs_human"
  | "booking_requested"
  | "booked";

export type MessageRole = "customer" | "ai_draft" | "owner";

export type ConversationIntent =
  | "appointment_request"
  | "reschedule"
  | "cancellation"
  | "price_enquiry"
  | "new_customer"
  | "general_question";

export type JourneyStage =
  | "enquiry"
  | "booked"
  | "confirmed"
  | "reminder_sent"
  | "checked_in"
  | "completed";

export type TimelineEventType =
  | "customer_message"
  | "ai_draft"
  | "ai_sent"
  | "staff_reply"
  | "appointment_booked"
  | "appointment_cancelled"
  | "appointment_rescheduled"
  | "payment_received"
  | "deposit_requested"
  | "deposit_paid"
  | "ai_memory_updated"
  | "booking_preference_learned"
  | "escalated_to_staff"
  | "smart_action_used"
  | "note_added"
  | "booking_requested"
  | "availability_checked"
  | "calendar_updated";

export interface TimelineDetail {
  label: string;
  value: string;
}

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  timestamp: string;          // ISO 8601
  title: string;              // badge label
  body?: string;              // main text (truncated if long)
  details?: TimelineDetail[]; // expandable key-value rows
  actor?: string;             // "AI", "System", staff name, customer name
  confidence?: number;        // for ai_draft events
}

export interface PendingAction {
  id: string;
  label: string;
  completed: boolean;
  priority?: "high" | "medium";
}

export interface ConversationMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  approved?: boolean;
  confidence?: number;
  reasoning?: string;
  reasoningSteps?: string[];
  deliveryStatus?: "sent" | "delivered" | "read";
}

// ─── Booking suggestion types ─────────────────────────────────────────────────

export interface TimelineSlot {
  time: string;
  label: string;
  status: "free" | "busy";
}

export interface BookingAlternative {
  label: string;
  time24: string;
  sameDay: boolean;
}

export interface BookingSuggestion {
  type: "booking" | "reschedule" | "rebook";
  staffId: number;
  staffName: string;
  staffColor: string;
  service: string;
  date: string;
  dateISO: string;           // "YYYY-MM-DD" for engine queries
  primaryTime: string;
  primaryTime24: string;
  duration: number;
  pricePence: number;
  alternatives: BookingAlternative[];
  timelineLabel: string;
  timeline: TimelineSlot[];
  rotaUnconfirmed?: boolean;
}

export interface Conversation {
  id: string;
  customerId: number;
  customerName: string;
  status: MessageStatus;
  intent: ConversationIntent;
  journeyStage: JourneyStage;
  pendingActions: PendingAction[];
  messages: ConversationMessage[];     // functional state (draft detection etc.)
  timeline: TimelineEvent[];           // display: full chronological history
  bookingSuggestion?: BookingSuggestion;
  createdAt: string;
  updatedAt: string;
}

// ─── Status config ────────────────────────────────────────────────────────────

export const STATUS_CONFIG: Record<
  MessageStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  new:               { label: "New",              bg: "bg-blue-100",    text: "text-blue-700",    dot: "bg-blue-500"    },
  ai_replied:        { label: "AI Replied",        bg: "bg-purple-100",  text: "text-purple-700",  dot: "bg-purple-500"  },
  needs_human:       { label: "Needs Human",       bg: "bg-amber-100",   text: "text-amber-700",   dot: "bg-amber-500"   },
  booking_requested: { label: "Booking Requested", bg: "bg-green-100",   text: "text-green-700",   dot: "bg-green-500"   },
  booked:            { label: "Booked",            bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500" },
};

// ─── Booking timeline slot helpers ────────────────────────────────────────────

function slot(time: string, label: string, status: "free" | "busy"): TimelineSlot {
  return { time, label, status };
}

// ─── Event factory helpers ────────────────────────────────────────────────────

function ev(
  id: string,
  type: TimelineEventType,
  timestamp: string,
  title: string,
  opts: Partial<Omit<TimelineEvent, "id" | "type" | "timestamp" | "title">> = {},
): TimelineEvent {
  return { id, type, timestamp, title, ...opts };
}

// ─── Demo conversations ───────────────────────────────────────────────────────

export const DEMO_CONVERSATIONS: Conversation[] = [

  // ── Ava Davis — cancel within 24 h ────────────────────────────────────────
  {
    id: "conv-5",
    customerId: 5,
    customerName: "Ava Davis",
    status: "needs_human",
    intent: "cancellation",
    journeyStage: "enquiry",
    pendingActions: [
      { id: "pa-5-1", label: "Confirm late-cancel fee decision",  completed: false, priority: "high" },
      { id: "pa-5-2", label: "Deposit required on rebook",       completed: false, priority: "high" },
      { id: "pa-5-3", label: "Offer alternative date",           completed: false },
    ],
    createdAt: "2026-06-25T09:32:00Z",
    updatedAt: "2026-06-25T09:33:00Z",
    bookingSuggestion: {
      type: "rebook",
      staffId: 1,
      staffName: "Sarah",
      staffColor: "#3B82F6",
      service: "Cut & Blow Dry",
      date: "Friday 3rd July",
      dateISO: "2026-07-03",
      primaryTime: "2:00pm", primaryTime24: "14:00",
      duration: 60, pricePence: 4000,
      alternatives: [
        { label: "1:00pm",  time24: "13:00", sameDay: true  },
        { label: "4:30pm",  time24: "16:30", sameDay: true  },
      ],
      timelineLabel: "Sarah · Friday 3rd July",
      timeline: [
        slot("09:00","9","busy"), slot("09:30","9:30","busy"),
        slot("10:00","10","free"), slot("10:30","10:30","free"),
        slot("11:00","11","busy"), slot("11:30","11:30","busy"),
        slot("12:00","12","busy"), slot("12:30","12:30","busy"),
        slot("13:00","1","free"), slot("13:30","1:30","free"),
        slot("14:00","2","free"), slot("14:30","2:30","free"),
        slot("15:00","3","free"), slot("15:30","3:30","busy"),
        slot("16:00","4","busy"), slot("16:30","4:30","free"),
        slot("17:00","5","free"), slot("17:30","5:30","free"),
      ],
    },
    messages: [
      {
        id: "m5-1", role: "customer", timestamp: "2026-06-25T09:32:00Z",
        content: "Hi, I'm really sorry for the short notice but I need to cancel my appointment for tomorrow. Something unexpected has come up. I hope it's not too much trouble.",
      },
      {
        id: "m5-2", role: "ai_draft", timestamp: "2026-06-25T09:33:00Z",
        confidence: 71,
        reasoning: "Cancellation inside the 24-hour window — human should confirm whether the late-cancel fee applies before sending.",
        reasoningSteps: [
          "Customer message identified as a late cancellation request.",
          "Appointment is within 24 hours — the salon's short-notice policy may apply.",
          "Customer has 4 previous visits but hasn't been seen in 23 weeks (at-risk status).",
          "AI drafted a polite acknowledgement without pre-waiving the fee — human must decide.",
          "Rebooking offer included to maintain the customer relationship.",
        ],
        content: "Hi Ava! Not a problem at all — thank you for letting us know. I've noted your cancellation request for tomorrow. Just so you're aware, as this is within 24 hours of your appointment our short-notice cancellation policy may apply. A member of our team will be in touch shortly to confirm everything with you.\n\nWe'd love to see you back soon — it's been a while! Once things settle down, shall I have a look at some dates for you?",
        approved: false,
      },
    ],
    timeline: [
      ev("t5-1","booking_preference_learned","2026-03-10T11:00:00Z","Booking Preference Learned",{
        actor: "AI",
        body: "AI identified Sarah as Ava's preferred stylist for Cut & Blow Dry appointments.",
        details: [{ label: "Stylist", value: "Sarah" }, { label: "Service", value: "Cut & Blow Dry" }, { label: "Source", value: "Historical booking pattern" }],
      }),
      ev("t5-2","appointment_booked","2026-05-28T10:15:00Z","Appointment Booked",{
        actor: "System",
        body: "Sarah · Cut & Blow Dry · Friday 26 June, 2:00pm",
        details: [{ label: "Staff", value: "Sarah" }, { label: "Service", value: "Cut & Blow Dry" }, { label: "Date", value: "Fri 26 Jun · 2:00pm" }, { label: "Duration", value: "60 minutes" }, { label: "Price", value: "£40" }],
      }),
      ev("t5-3","deposit_requested","2026-05-28T10:16:00Z","Deposit Requested",{
        actor: "System",
        body: "£10 holding deposit requested to confirm the booking.",
        details: [{ label: "Amount", value: "£10" }, { label: "Reason", value: "Required for all bookings (customer policy)" }],
      }),
      ev("t5-4","deposit_paid","2026-05-28T14:42:00Z","Deposit Paid",{
        actor: "Ava Davis",
        body: "£10 deposit received via card payment. Booking confirmed.",
        details: [{ label: "Amount", value: "£10" }, { label: "Method", value: "Card (online)" }, { label: "Status", value: "Confirmed" }],
      }),
      ev("t5-5","ai_memory_updated","2026-06-18T09:00:00Z","AI Memory Updated",{
        actor: "AI",
        body: "Ava has not visited in 23 weeks. Health score updated to At Risk (39/100).",
        details: [{ label: "Health score", value: "39/100" }, { label: "Status", value: "At Risk" }, { label: "Last visit", value: "15 Jan 2026 (23 weeks ago)" }],
      }),
      ev("t5-6","customer_message","2026-06-25T09:32:00Z","Customer Message",{
        actor: "Ava Davis",
        body: "Hi, I'm really sorry for the short notice but I need to cancel my appointment for tomorrow. Something unexpected has come up. I hope it's not too much trouble.",
      }),
      ev("t5-7","ai_draft","2026-06-25T09:33:00Z","AI Draft Prepared",{
        actor: "AI",
        confidence: 71,
        body: "Polite cancellation acknowledgement with late-cancel policy notice. Rebooking offer included.",
        details: [{ label: "Confidence", value: "71% — Moderate" }, { label: "Flag", value: "Late cancellation within 24h" }, { label: "Decision needed", value: "Whether to waive or apply cancellation fee" }],
      }),
      ev("t5-8","escalated_to_staff","2026-06-25T09:33:00Z","Escalated to Staff",{
        actor: "AI",
        body: "Conversation flagged for human review — AI cannot decide on late-cancel fee policy.",
        details: [{ label: "Reason", value: "Late cancellation within 24h — fee decision required" }, { label: "Priority", value: "High" }],
      }),
    ],
  },

  // ── Jessica Miller — book with Sarah next Thursday ────────────────────────
  {
    id: "conv-1",
    customerId: 1,
    customerName: "Jessica Miller",
    status: "booking_requested",
    intent: "appointment_request",
    journeyStage: "enquiry",
    pendingActions: [
      { id: "pa-1-1", label: "Confirm July rota before replying", completed: false, priority: "high" },
      { id: "pa-1-2", label: "Check Sarah's Thursday availability", completed: false },
    ],
    createdAt: "2026-06-25T09:22:00Z",
    updatedAt: "2026-06-25T09:23:00Z",
    bookingSuggestion: {
      type: "booking",
      staffId: 1,
      staffName: "Sarah",
      staffColor: "#3B82F6",
      service: "Cut & Blow Dry",
      date: "Thursday 2nd July",
      dateISO: "2026-07-02",
      primaryTime: "2:00pm", primaryTime24: "14:00",
      duration: 60, pricePence: 4000,
      alternatives: [
        { label: "3:00pm", time24: "15:00", sameDay: true },
        { label: "5:00pm", time24: "17:00", sameDay: true },
      ],
      timelineLabel: "Sarah · Thursday 2nd July",
      rotaUnconfirmed: true,
      timeline: [
        slot("09:00","9","free"), slot("09:30","9:30","busy"),
        slot("10:00","10","busy"), slot("10:30","10:30","busy"),
        slot("11:00","11","free"), slot("11:30","11:30","free"),
        slot("12:00","12","busy"), slot("12:30","12:30","busy"),
        slot("13:00","1","free"), slot("13:30","1:30","free"),
        slot("14:00","2","free"), slot("14:30","2:30","free"),
        slot("15:00","3","free"), slot("15:30","3:30","free"),
        slot("16:00","4","busy"), slot("16:30","4:30","busy"),
        slot("17:00","5","free"), slot("17:30","5:30","free"),
      ],
    },
    messages: [
      {
        id: "m1-1", role: "customer", timestamp: "2026-06-25T09:22:00Z",
        content: "Hi! I'd love to book in with Sarah next Thursday afternoon for my usual Cut & Blow Dry if she's available? 😊",
      },
      {
        id: "m1-2", role: "ai_draft", timestamp: "2026-06-25T09:23:00Z",
        confidence: 64,
        reasoning: "Booking intent clear, but July rota unconfirmed — AI cannot commit to specific times.",
        reasoningSteps: [
          "Customer has clearly requested to book with Sarah on Thursday 2nd July.",
          "Preferred service identified: Cut & Blow Dry (60 min · £40) based on booking history.",
          "2nd July falls in July — the rota for this period has not yet been published.",
          "AI cannot verify Sarah's actual availability without confirmed rota data.",
          "Reply acknowledges the request and flags to the team rather than committing to a slot.",
        ],
        content: "Hi Jessica! Great to hear from you 😊 I'd love to get you booked in with Sarah for your usual Cut & Blow Dry (60 mins · £40).\n\nI just want to be upfront — our July rota is still being finalised, so I can't confirm specific times for 2nd July just yet. I'll flag this to the team now and we'll come back to you as soon as availability is confirmed — it shouldn't be long! 💇‍♀️",
        approved: false,
      },
    ],
    timeline: [
      ev("t1-1","booking_preference_learned","2025-11-12T10:00:00Z","Booking Preference Learned",{
        actor: "AI",
        body: "AI identified Sarah as Jessica's preferred stylist and Thursday afternoons as her preferred slot.",
        details: [{ label: "Stylist", value: "Sarah" }, { label: "Preferred day", value: "Thursday" }, { label: "Preferred time", value: "Afternoon (1–5pm)" }, { label: "Source", value: "6 consecutive bookings" }],
      }),
      ev("t1-2","ai_memory_updated","2026-01-08T09:00:00Z","AI Memory Updated",{
        actor: "AI",
        body: "Jessica tagged as VIP — 12-month loyalty, consistent Thursday bookings, never cancelled.",
        details: [{ label: "Tag added", value: "VIP" }, { label: "Health score", value: "94/100 — Excellent" }, { label: "Visit streak", value: "8 visits, no cancellations" }],
      }),
      ev("t1-3","appointment_booked","2026-05-26T10:30:00Z","Appointment Booked",{
        actor: "Jessica Miller",
        body: "Sarah · Cut & Blow Dry · Thursday 18 June, 2:00pm",
        details: [{ label: "Staff", value: "Sarah" }, { label: "Service", value: "Cut & Blow Dry" }, { label: "Date", value: "Thu 18 Jun · 2:00pm" }, { label: "Price", value: "£40" }],
      }),
      ev("t1-4","payment_received","2026-06-18T16:10:00Z","Payment Received",{
        actor: "System",
        body: "£40 received for Cut & Blow Dry on 18 June.",
        details: [{ label: "Amount", value: "£40" }, { label: "Service", value: "Cut & Blow Dry" }, { label: "Method", value: "Card (in-salon)" }],
      }),
      ev("t1-5","customer_message","2026-06-25T09:22:00Z","Customer Message",{
        actor: "Jessica Miller",
        body: "Hi! I'd love to book in with Sarah next Thursday afternoon for my usual Cut & Blow Dry if she's available? 😊",
      }),
      ev("t1-6","ai_draft","2026-06-25T09:23:00Z","AI Draft Prepared",{
        actor: "AI",
        confidence: 64,
        body: "Booking intent clear, but July rota unconfirmed. AI flagged the uncertainty instead of committing.",
        details: [{ label: "Confidence", value: "64% — Low (rota gap)" }, { label: "Requested date", value: "Thursday 2nd July" }, { label: "Blocker", value: "July rota not yet confirmed" }],
      }),
    ],
  },

  // ── Priya Khan — reschedule colour appointment ────────────────────────────
  {
    id: "conv-2",
    customerId: 2,
    customerName: "Priya Khan",
    status: "ai_replied",
    intent: "reschedule",
    journeyStage: "enquiry",
    pendingActions: [
      { id: "pa-2-1", label: "Waiting for rota confirmation (week of 15 Jul)", completed: false, priority: "high" },
      { id: "pa-2-2", label: "Confirm Samantha's availability before replying", completed: false },
    ],
    createdAt: "2026-06-25T07:55:00Z",
    updatedAt: "2026-06-25T07:57:00Z",
    bookingSuggestion: {
      type: "reschedule",
      staffId: 2,
      staffName: "Samantha",
      staffColor: "#8B5CF6",
      service: "Colour Consultation",
      date: "Wednesday 15th July",
      dateISO: "2026-07-15",
      primaryTime: "9:00am", primaryTime24: "09:00",
      duration: 180, pricePence: 12000,
      alternatives: [
        { label: "Thu 16 Jul, 9am", time24: "09:00", sameDay: false },
        { label: "Sat 18 Jul, 9am", time24: "09:00", sameDay: false },
      ],
      timelineLabel: "Samantha · Wednesday 15th July",
      rotaUnconfirmed: true,
      timeline: [
        slot("09:00","9","free"), slot("09:30","9:30","free"),
        slot("10:00","10","free"), slot("10:30","10:30","free"),
        slot("11:00","11","free"), slot("11:30","11:30","free"),
        slot("12:00","12","busy"), slot("12:30","12:30","busy"),
        slot("13:00","1","busy"), slot("13:30","1:30","busy"),
        slot("14:00","2","free"), slot("14:30","2:30","free"),
        slot("15:00","3","free"), slot("15:30","3:30","busy"),
        slot("16:00","4","busy"), slot("16:30","4:30","busy"),
        slot("17:00","5","free"), slot("17:30","5:30","busy"),
      ],
    },
    messages: [
      {
        id: "m2-1", role: "customer", timestamp: "2026-06-25T07:55:00Z",
        content: "Hey! Something's come up and I need to move my colour appointment on 8th July. Is it possible to look at the following week instead?",
      },
      {
        id: "m2-2", role: "ai_draft", timestamp: "2026-06-25T07:57:00Z",
        confidence: 61,
        reasoning: "Reschedule intent clear, but week of 15–18 Jul is outside confirmed rota — AI cannot offer specific dates.",
        reasoningSteps: [
          "Customer wants to move an existing booking from 8th July to the following week.",
          "Preferred stylist: Samantha (Colour Specialist) — confirmed from booking history.",
          "The week of 14–18th July is outside the confirmed rota window.",
          "A 180-minute colour consultation requires a long confirmed slot — guessing would be harmful.",
          "AI replied transparently and flagged to the team rather than inventing availability.",
        ],
        content: "Hi Priya! Of course — not a problem at all, we'll find you a great alternative with Samantha.\n\nI should be transparent: our rota for the week of 14th–18th July hasn't been confirmed yet, so I can't offer specific days right now. I'll let the team know straight away and we'll be back in touch as soon as availability is confirmed — we'll make sure to keep a proper slot for your colour consultation too. 🗓️",
        approved: false,
      },
    ],
    timeline: [
      ev("t2-1","booking_preference_learned","2026-02-14T11:00:00Z","Booking Preference Learned",{
        actor: "AI",
        body: "Samantha identified as Priya's preferred stylist. Colour consultations booked every 5–6 weeks.",
        details: [{ label: "Stylist", value: "Samantha" }, { label: "Service", value: "Colour Consultation" }, { label: "Frequency", value: "Every 5–6 weeks" }],
      }),
      ev("t2-2","appointment_booked","2026-06-11T09:30:00Z","Appointment Booked",{
        actor: "Priya Khan",
        body: "Samantha · Colour Consultation · Tuesday 8 July, 9:00am",
        details: [{ label: "Staff", value: "Samantha" }, { label: "Service", value: "Colour Consultation (3h)" }, { label: "Date", value: "Tue 8 Jul · 9:00am" }, { label: "Price", value: "£120" }],
      }),
      ev("t2-3","deposit_requested","2026-06-11T09:31:00Z","Deposit Requested",{
        actor: "System",
        body: "£30 holding deposit requested for colour appointment.",
        details: [{ label: "Amount", value: "£30" }, { label: "Policy", value: "Required for colour services" }],
      }),
      ev("t2-4","deposit_paid","2026-06-11T16:55:00Z","Deposit Paid",{
        actor: "Priya Khan",
        body: "£30 deposit received. Booking confirmed for 8 July.",
        details: [{ label: "Amount", value: "£30" }, { label: "Method", value: "Card (online)" }],
      }),
      ev("t2-5","ai_memory_updated","2026-06-18T09:00:00Z","AI Memory Updated",{
        actor: "AI",
        body: "Priya's colour cycle updated — due for her next appointment approximately every 35 days.",
        details: [{ label: "Cycle length", value: "~35 days" }, { label: "Next predicted", value: "Early July 2026" }],
      }),
      ev("t2-6","customer_message","2026-06-25T07:55:00Z","Customer Message",{
        actor: "Priya Khan",
        body: "Hey! Something's come up and I need to move my colour appointment on 8th July. Is it possible to look at the following week instead?",
      }),
      ev("t2-7","ai_draft","2026-06-25T07:57:00Z","AI Draft Prepared",{
        actor: "AI",
        confidence: 61,
        body: "Acknowledged reschedule request. Could not offer specific dates — July rota unconfirmed for week of 15th.",
        details: [{ label: "Confidence", value: "61% — Low (rota gap)" }, { label: "Requested week", value: "14–18 July" }, { label: "Blocker", value: "Rota not confirmed for that period" }],
      }),
    ],
  },

  // ── Nina Wilson — balayage price enquiry ──────────────────────────────────
  {
    id: "conv-4",
    customerId: 4,
    customerName: "Nina Wilson",
    status: "ai_replied",
    intent: "price_enquiry",
    journeyStage: "enquiry",
    pendingActions: [],
    createdAt: "2026-06-25T06:55:00Z",
    updatedAt: "2026-06-25T06:56:00Z",
    messages: [
      {
        id: "m4-1", role: "customer", timestamp: "2026-06-25T06:55:00Z",
        content: "Hi! Quick question — how much does balayage cost, and roughly how long am I looking at in the salon?",
      },
      {
        id: "m4-2", role: "ai_draft", timestamp: "2026-06-25T06:56:00Z",
        confidence: 92,
        reasoning: "Straightforward pricing enquiry — complete answer covering cost, duration, patch test, deposit, and next step.",
        reasoningSteps: [
          "Customer asked about balayage cost and duration — a standard price enquiry.",
          "Balayage price retrieved: £120, 3 hours, carried out by Samantha.",
          "Patch test requirement correctly flagged — this customer has no patch test on record.",
          "Deposit and consultation requirements included per salon policy.",
          "Reply ends with a soft call-to-action to check availability — appropriate next step.",
        ],
        content: "Hi Nina! Balayage is £120 and takes around 3 hours in the salon — worth every minute for the result! ✨ It's carried out by Samantha, our colour specialist.\n\nAs it's a colour treatment, we do require a patch test on record and a deposit to secure the booking, along with a brief consultation beforehand. Shall I check Samantha's availability for you?",
        approved: false,
      },
    ],
    timeline: [
      ev("t4-1","ai_memory_updated","2026-04-02T10:00:00Z","AI Memory Updated",{
        actor: "AI",
        body: "Nina marked as Inactive — no visits in over 18 months. Re-engagement opportunity flagged.",
        details: [{ label: "Status", value: "Inactive" }, { label: "Last visit", value: "> 18 months ago" }, { label: "Flag", value: "Re-engagement candidate" }],
      }),
      ev("t4-2","booking_preference_learned","2026-06-01T09:00:00Z","Booking Preference Noted",{
        actor: "AI",
        body: "Interest in balayage services detected from an earlier Instagram enquiry.",
        details: [{ label: "Interested in", value: "Balayage" }, { label: "Source", value: "Previous social media enquiry" }],
      }),
      ev("t4-3","customer_message","2026-06-25T06:55:00Z","Customer Message",{
        actor: "Nina Wilson",
        body: "Hi! Quick question — how much does balayage cost, and roughly how long am I looking at in the salon?",
      }),
      ev("t4-4","ai_draft","2026-06-25T06:56:00Z","AI Draft Prepared",{
        actor: "AI",
        confidence: 92,
        body: "Comprehensive pricing response: £120, 3h, Samantha. Patch test + deposit requirements included.",
        details: [{ label: "Confidence", value: "92% — High" }, { label: "Service", value: "Balayage · £120 · 3 hours" }, { label: "Note", value: "Patch test required (not on record)" }],
      }),
    ],
  },

  // ── Chloe Roberts — first colour / patch test ─────────────────────────────
  {
    id: "conv-3",
    customerId: 3,
    customerName: "Chloe Roberts",
    status: "needs_human",
    intent: "new_customer",
    journeyStage: "enquiry",
    pendingActions: [
      { id: "pa-3-1", label: "Patch test required before any booking",    completed: false, priority: "high" },
      { id: "pa-3-2", label: "Book free consultation with Samantha",      completed: false },
      { id: "pa-3-3", label: "Send new client welcome information",        completed: false },
    ],
    createdAt: "2026-06-24T15:30:00Z",
    updatedAt: "2026-06-24T15:32:00Z",
    messages: [
      {
        id: "m3-1", role: "customer", timestamp: "2026-06-24T15:30:00Z",
        content: "Hi there! I've been thinking about getting my hair coloured for the first time — maybe some highlights or balayage. Is there anything I need to do before booking, or can I just come straight in?",
      },
      {
        id: "m3-2", role: "ai_draft", timestamp: "2026-06-24T15:32:00Z",
        confidence: 58,
        reasoning: "New client, first colour — AI cannot assess suitability. Human consultation strongly recommended before any commitment.",
        reasoningSteps: [
          "New customer — no previous visit history found in the system.",
          "Requesting a colour treatment for the first time (highlights or balayage).",
          "Salon policy requires a patch test at least 48 hours before any colour service.",
          "Hair suitability and condition cannot be assessed without in-person consultation.",
          "AI correctly refused to book and offered a patch test + consultation pathway instead.",
        ],
        content: "Hi Chloe! How exciting — we'd love to help you with your first colour treatment! 🌈\n\nBefore any colour service, we do require a patch test at least 48 hours before your appointment. It's a quick, free visit where we apply a small amount of the product to your skin to check for any reaction.\n\nAfter that, we'll book you in for a consultation with Samantha, our colour specialist, so we can find the perfect look together. Shall I get you started with a patch test appointment?",
        approved: false,
      },
    ],
    timeline: [
      ev("t3-1","customer_message","2026-06-24T15:30:00Z","Customer Message",{
        actor: "Chloe Roberts",
        body: "Hi there! I've been thinking about getting my hair coloured for the first time — maybe some highlights or balayage. Is there anything I need to do before booking, or can I just come straight in?",
      }),
      ev("t3-2","ai_draft","2026-06-24T15:32:00Z","AI Draft Prepared",{
        actor: "AI",
        confidence: 58,
        body: "New client — AI directed to patch test + consultation pathway. Did not book. Human recommended.",
        details: [{ label: "Confidence", value: "58% — Low" }, { label: "Customer type", value: "New (no history)" }, { label: "Required", value: "Patch test (48h before) + consultation" }],
      }),
      ev("t3-3","booking_preference_learned","2026-06-24T15:32:00Z","Booking Preference Noted",{
        actor: "AI",
        body: "Interest in first-time colour (highlights or balayage) noted. No stylist preference yet.",
        details: [{ label: "Interest", value: "Highlights or balayage" }, { label: "Patch test", value: "Not on record — required before booking" }],
      }),
      ev("t3-4","escalated_to_staff","2026-06-24T15:32:00Z","Escalated to Staff",{
        actor: "AI",
        body: "New customer enquiry escalated — requires in-person consultation and patch test before any booking can be confirmed.",
        details: [{ label: "Reason", value: "New customer, first colour — cannot assess suitability remotely" }, { label: "Priority", value: "Normal" }],
      }),
    ],
  },
];
