// ─── Types ────────────────────────────────────────────────────────────────────

export type MessageStatus =
  | "new"
  | "ai_replied"
  | "needs_human"
  | "booking_requested"
  | "booked";

export type MessageRole = "customer" | "ai_draft" | "owner";

export interface ConversationMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;      // ISO 8601
  approved?: boolean;     // true once an ai_draft is approved and sent
  confidence?: number;    // 0–100, present on ai_draft messages
  reasoning?: string;     // one-sentence explanation of why this reply was chosen
}

export interface Conversation {
  id: string;
  customerId: number;
  customerName: string;
  status: MessageStatus;
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
}

// ─── Status config ────────────────────────────────────────────────────────────

export const STATUS_CONFIG: Record<
  MessageStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  new:               { label: "New",               bg: "bg-blue-100",    text: "text-blue-700",    dot: "bg-blue-500"    },
  ai_replied:        { label: "AI Replied",         bg: "bg-purple-100",  text: "text-purple-700",  dot: "bg-purple-500"  },
  needs_human:       { label: "Needs Human",        bg: "bg-amber-100",   text: "text-amber-700",   dot: "bg-amber-500"   },
  booking_requested: { label: "Booking Requested",  bg: "bg-green-100",   text: "text-green-700",   dot: "bg-green-500"   },
  booked:            { label: "Booked",             bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500" },
};

// ─── Demo data ────────────────────────────────────────────────────────────────
// Today: 2026-06-25T09:52:00

export const DEMO_CONVERSATIONS: Conversation[] = [

  // ── Ava Davis — cancel within 24 h (most recent) ──────────────────────────
  {
    id: "conv-5",
    customerId: 5,
    customerName: "Ava Davis",
    status: "needs_human",
    createdAt: "2026-06-25T09:32:00Z",
    updatedAt: "2026-06-25T09:33:00Z",
    messages: [
      {
        id: "m5-1",
        role: "customer",
        timestamp: "2026-06-25T09:32:00Z",
        content:
          "Hi, I'm really sorry for the short notice but I need to cancel my appointment for tomorrow. Something unexpected has come up. I hope it's not too much trouble.",
      },
      {
        id: "m5-2",
        role: "ai_draft",
        timestamp: "2026-06-25T09:33:00Z",
        confidence: 71,
        reasoning:
          "Cancellation falls inside the 24-hour policy window — the AI has drafted a polite acknowledgement, but a human should confirm whether the late-cancel fee applies before sending.",
        content:
          "Hi Ava! Not a problem at all — thank you for letting us know. I've noted your cancellation request for tomorrow. Just so you're aware, as this is within 24 hours of your appointment our short-notice cancellation policy may apply. A member of our team will be in touch shortly to confirm everything with you.\n\nWe'd love to see you back soon — it's been a while! Once things settle down, shall I have a look at some dates for you?",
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
    createdAt: "2026-06-25T09:22:00Z",
    updatedAt: "2026-06-25T09:23:00Z",
    messages: [
      {
        id: "m1-1",
        role: "customer",
        timestamp: "2026-06-25T09:22:00Z",
        content:
          "Hi! I'd love to book in with Sarah next Thursday afternoon for my usual Cut & Blow Dry if she's available? 😊",
      },
      {
        id: "m1-2",
        role: "ai_draft",
        timestamp: "2026-06-25T09:23:00Z",
        confidence: 94,
        reasoning:
          "Clear booking request from a returning VIP client — Sarah's availability on 2nd July is confirmed and the service, duration, and price all match Jessica's known preferences.",
        content:
          "Hi Jessica! Great to hear from you 😊 I can see Sarah is available next Thursday 2nd July. For the afternoon I have 2:00pm or 3:00pm free for a Cut & Blow Dry (60 mins · £40). Which would work best for you?\n\nNo deposit required for this service. We look forward to seeing you — your last visit was on 18th June. 💇‍♀️",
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
    createdAt: "2026-06-25T07:55:00Z",
    updatedAt: "2026-06-25T07:57:00Z",
    messages: [
      {
        id: "m2-1",
        role: "customer",
        timestamp: "2026-06-25T07:55:00Z",
        content:
          "Hey! Something's come up and I need to move my colour appointment on 8th July. Is it possible to look at the following week instead?",
      },
      {
        id: "m2-2",
        role: "ai_draft",
        timestamp: "2026-06-25T07:57:00Z",
        confidence: 86,
        reasoning:
          "Reschedule request is clear, but colour consultations require careful slot allocation — verify Samantha's full week 15–18 July availability before confirming.",
        content:
          "Hi Priya! Of course — not a problem at all. Your current booking is with Samantha on 8th July. Looking at the following week, Samantha is available Wednesday 15th through to Saturday 18th July.\n\nDo any of those days work for you? As a reminder, your appointment does include a colour consultation, so we'll want to keep a good slot. Happy to hold something while you check your diary! 🗓️",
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
    createdAt: "2026-06-25T06:55:00Z",
    updatedAt: "2026-06-25T06:56:00Z",
    messages: [
      {
        id: "m4-1",
        role: "customer",
        timestamp: "2026-06-25T06:55:00Z",
        content:
          "Hi! Quick question — how much does balayage cost, and roughly how long am I looking at in the salon?",
      },
      {
        id: "m4-2",
        role: "ai_draft",
        timestamp: "2026-06-25T06:56:00Z",
        confidence: 92,
        reasoning:
          "Straightforward pricing enquiry — the reply correctly includes service cost, duration, patch test requirement, deposit policy, and an offer to book, covering all necessary information.",
        content:
          "Hi Nina! Balayage is £120 and takes around 3 hours in the salon — worth every minute for the result! ✨ It's carried out by Samantha, our colour specialist.\n\nAs it's a colour treatment, we do require a patch test on record and a deposit to secure the booking, along with a brief consultation beforehand. Shall I check Samantha's availability for you?",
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
    createdAt: "2026-06-24T15:30:00Z",
    updatedAt: "2026-06-24T15:32:00Z",
    messages: [
      {
        id: "m3-1",
        role: "customer",
        timestamp: "2026-06-24T15:30:00Z",
        content:
          "Hi there! I've been thinking about getting my hair coloured for the first time — maybe some highlights or balayage. Is there anything I need to do before booking, or can I just come straight in?",
      },
      {
        id: "m3-2",
        role: "ai_draft",
        timestamp: "2026-06-24T15:32:00Z",
        confidence: 58,
        reasoning:
          "New client with no appointment history requesting a first colour treatment — the AI cannot assess suitability or hair condition, and a human consultation is strongly recommended before committing to a service.",
        content:
          "Hi Chloe! How exciting — we'd love to help you with your first colour treatment! 🌈\n\nBefore any colour service, we do require a patch test at least 48 hours before your appointment. It's a quick, free visit where we apply a small amount of the product to your skin to check for any reaction.\n\nAfter that, we'll book you in for a consultation with Samantha, our colour specialist, so we can find the perfect look together. Shall I get you started with a patch test appointment?",
        approved: false,
      },
    ],
  },
];
