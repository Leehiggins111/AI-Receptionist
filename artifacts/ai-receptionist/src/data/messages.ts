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
  staffName: string;
  staffColor: string;
  service: string;
  date: string;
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
  messages: ConversationMessage[];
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

// ─── Timeline helpers ─────────────────────────────────────────────────────────

function slot(time: string, label: string, status: "free" | "busy"): TimelineSlot {
  return { time, label, status };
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
      { id: "pa-5-1", label: "Confirm late-cancel fee decision", completed: false, priority: "high" },
      { id: "pa-5-2", label: "Deposit required on rebook", completed: false, priority: "high" },
      { id: "pa-5-3", label: "Offer alternative date", completed: false },
    ],
    createdAt: "2026-06-25T09:32:00Z",
    updatedAt: "2026-06-25T09:33:00Z",
    bookingSuggestion: {
      type: "rebook",
      staffName: "Sarah",
      staffColor: "#3B82F6",
      service: "Cut & Blow Dry",
      date: "Friday 3rd July",
      primaryTime: "2:00pm",
      primaryTime24: "14:00",
      duration: 60,
      pricePence: 4000,
      alternatives: [
        { label: "1:00pm", time24: "13:00", sameDay: true },
        { label: "4:30pm", time24: "16:30", sameDay: true },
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
        id: "m5-1",
        role: "customer",
        timestamp: "2026-06-25T09:32:00Z",
        content: "Hi, I'm really sorry for the short notice but I need to cancel my appointment for tomorrow. Something unexpected has come up. I hope it's not too much trouble.",
      },
      {
        id: "m5-2",
        role: "ai_draft",
        timestamp: "2026-06-25T09:33:00Z",
        confidence: 71,
        reasoning: "Cancellation falls inside the 24-hour policy window — the AI has drafted a polite acknowledgement, but a human should confirm whether the late-cancel fee applies before sending.",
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
      staffName: "Sarah",
      staffColor: "#3B82F6",
      service: "Cut & Blow Dry",
      date: "Thursday 2nd July",
      primaryTime: "2:00pm",
      primaryTime24: "14:00",
      duration: 60,
      pricePence: 4000,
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
        id: "m1-1",
        role: "customer",
        timestamp: "2026-06-25T09:22:00Z",
        content: "Hi! I'd love to book in with Sarah next Thursday afternoon for my usual Cut & Blow Dry if she's available? 😊",
      },
      {
        id: "m1-2",
        role: "ai_draft",
        timestamp: "2026-06-25T09:23:00Z",
        confidence: 64,
        reasoning: "Booking intent and preferred stylist are clear, but July's rota has not yet been confirmed — the AI cannot verify Sarah's availability on 2nd July and must not commit to specific times.",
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
      staffName: "Samantha",
      staffColor: "#8B5CF6",
      service: "Colour Consultation",
      date: "Wednesday 15th July",
      primaryTime: "9:00am",
      primaryTime24: "09:00",
      duration: 180,
      pricePence: 12000,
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
        id: "m2-1",
        role: "customer",
        timestamp: "2026-06-25T07:55:00Z",
        content: "Hey! Something's come up and I need to move my colour appointment on 8th July. Is it possible to look at the following week instead?",
      },
      {
        id: "m2-2",
        role: "ai_draft",
        timestamp: "2026-06-25T07:57:00Z",
        confidence: 61,
        reasoning: "Reschedule intent is clearly understood, but the requested week of 15–18th July falls outside the confirmed rota period — Samantha's availability cannot be verified and offering specific dates would be misleading.",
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
        id: "m4-1",
        role: "customer",
        timestamp: "2026-06-25T06:55:00Z",
        content: "Hi! Quick question — how much does balayage cost, and roughly how long am I looking at in the salon?",
      },
      {
        id: "m4-2",
        role: "ai_draft",
        timestamp: "2026-06-25T06:56:00Z",
        confidence: 92,
        reasoning: "Straightforward pricing enquiry — the reply correctly includes service cost, duration, patch test requirement, deposit policy, and an offer to book, covering all necessary information.",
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
      { id: "pa-3-1", label: "Patch test required before any booking", completed: false, priority: "high" },
      { id: "pa-3-2", label: "Book free consultation with Samantha", completed: false },
      { id: "pa-3-3", label: "Send new client welcome information", completed: false },
    ],
    createdAt: "2026-06-24T15:30:00Z",
    updatedAt: "2026-06-24T15:32:00Z",
    messages: [
      {
        id: "m3-1",
        role: "customer",
        timestamp: "2026-06-24T15:30:00Z",
        content: "Hi there! I've been thinking about getting my hair coloured for the first time — maybe some highlights or balayage. Is there anything I need to do before booking, or can I just come straight in?",
      },
      {
        id: "m3-2",
        role: "ai_draft",
        timestamp: "2026-06-24T15:32:00Z",
        confidence: 58,
        reasoning: "New client with no appointment history requesting a first colour treatment — the AI cannot assess suitability or hair condition, and a human consultation is strongly recommended before committing to a service.",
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
  },
];
