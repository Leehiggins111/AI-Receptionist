// ─── Types ────────────────────────────────────────────────────────────────────

export type CustomerStatus = "active" | "new" | "vip" | "inactive";

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  status: CustomerStatus;
  preferredStaffId?: number;   // references DEMO_STAFF id
  preferredService?: string;
  // Notes (all optional, admin-editable)
  internalNotes?: string;
  hairColourNotes?: string;
  allergies?: string;
  preferences?: string;
  createdAt: string;           // ISO 8601
}

export interface CustomerAppointment {
  id: string;
  customerId: number;
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // "HH:MM"
  service: string;
  staffId: number;
  staffName: string;
  pricePence: number;
  status: "upcoming" | "completed" | "cancelled" | "no-show";
}

export interface CustomerMessage {
  id: string;
  customerId: number;
  direction: "inbound" | "outbound";
  channel: "sms" | "whatsapp" | "email";
  content: string;
  sentAt: string;  // ISO 8601
  read: boolean;
}

// ─── Status config ────────────────────────────────────────────────────────────

export const CUSTOMER_STATUS_CONFIG: Record<
  CustomerStatus,
  { label: string; cls: string; dot: string }
> = {
  vip:      { label: "VIP",      cls: "bg-amber-50 text-amber-700 border border-amber-200",   dot: "#F59E0B" },
  active:   { label: "Active",   cls: "bg-emerald-50 text-emerald-700 border border-emerald-200", dot: "#10B981" },
  new:      { label: "New",      cls: "bg-blue-50 text-blue-700 border border-blue-200",      dot: "#3B82F6" },
  inactive: { label: "Inactive", cls: "bg-slate-100 text-slate-500 border border-slate-200", dot: "#9CA3AF" },
};

/** Deterministic color for a customer avatar (cycles through palette). */
const AVATAR_COLORS = [
  "#3B82F6", "#8B5CF6", "#EC4899", "#10B981",
  "#F97316", "#EF4444", "#14B8A6", "#6366F1",
];
export function customerAvatarColor(id: number): string {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

/** Formatted price from pence, e.g. 4500 → "£45.00" */
export function formatPrice(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

// ─── Demo data ────────────────────────────────────────────────────────────────

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 1,
    name: "Jessica Miller",
    phone: "07700 100001",
    email: "jessica.miller@example.com",
    status: "vip",
    preferredStaffId: 1,
    preferredService: "Cut & Blow Dry",
    internalNotes: "Loyal client since 2020. Always punctual and very easy to work with. Refers friends regularly.",
    hairColourNotes: "Fine, naturally straight hair. Sensitive scalp — use gentle shampoo. Natural dark blonde.",
    allergies: "Patch tested for PPD — negative (June 2025). Re-test annually.",
    preferences: "Prefers Thursday appointments, ideally morning. Loves a coffee on arrival. Likes a 6-week reminder text.",
    createdAt: "2020-03-10T09:00:00Z",
  },
  {
    id: 2,
    name: "Priya Khan",
    phone: "07700 100002",
    email: "priya.khan@example.com",
    status: "active",
    preferredStaffId: 2,
    preferredService: "Highlights",
    internalNotes: "Books 4–5 times per year. Usually highlights but has asked about balayage.",
    hairColourNotes: "Dark brown base, level 3. T18 toner used last visit. Keeps natural colour between colour services.",
    allergies: "No known allergies.",
    preferences: "Prefers afternoon appointments. Wednesday is best. Doesn't like too much small talk.",
    createdAt: "2023-09-05T10:30:00Z",
  },
  {
    id: 3,
    name: "Chloe Roberts",
    phone: "07700 100003",
    email: "chloe.roberts@example.com",
    status: "new",
    internalNotes: "First visit today. Came in as a walk-in. Seemed pleased with service.",
    hairColourNotes: "Short, fine hair. Natural colour — no previous colouring history.",
    allergies: "Patch test required before any colour services.",
    preferences: "Happy with any stylist.",
    createdAt: "2026-06-25T09:00:00Z",
  },
  {
    id: 4,
    name: "Nina Wilson",
    phone: "07700 100004",
    email: "nina.wilson@example.com",
    status: "active",
    preferredStaffId: 1,
    preferredService: "Balayage",
    internalNotes: "Regular balayage client. Very specific about her look — always check her reference photos before starting.",
    hairColourNotes: "Medium brown base. Balayage maintained from root to mid-length. 30 vol developer. Olaplex treatment included.",
    allergies: "Mild sensitivity to bleach — monitor during application. Limit processing time to 35 minutes.",
    preferences: "Saturday mornings preferred. Likes a head massage with her wash.",
    createdAt: "2024-01-20T11:00:00Z",
  },
  {
    id: 5,
    name: "Ava Davis",
    phone: "07700 100005",
    email: "ava.davis@example.com",
    status: "inactive",
    preferredStaffId: 1,
    preferredService: "Cut & Blow Dry",
    internalNotes: "Has not booked since January 2026. Consider a win-back offer.",
    hairColourNotes: "Shoulder-length, medium-weight hair. Previously had a graduated bob.",
    allergies: "None.",
    preferences: "Used to book Fridays. Mentioned she was busy with a new job.",
    createdAt: "2022-07-14T14:00:00Z",
  },
];

export const DEMO_CUSTOMER_APPOINTMENTS: CustomerAppointment[] = [
  // Jessica Miller ──────────────────────────────────────────────────────────
  { id: "ca-1-1", customerId: 1, date: "2026-07-09", startTime: "10:00", endTime: "11:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah", pricePence: 4500, status: "upcoming" },
  { id: "ca-1-2", customerId: 1, date: "2026-06-18", startTime: "09:00", endTime: "10:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah", pricePence: 4500, status: "completed" },
  { id: "ca-1-3", customerId: 1, date: "2026-05-14", startTime: "10:00", endTime: "11:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah", pricePence: 4500, status: "completed" },
  { id: "ca-1-4", customerId: 1, date: "2026-04-02", startTime: "11:00", endTime: "13:00", service: "Balayage",       staffId: 1, staffName: "Sarah", pricePence: 9000, status: "completed" },
  { id: "ca-1-5", customerId: 1, date: "2026-02-26", startTime: "09:00", endTime: "10:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah", pricePence: 4500, status: "completed" },
  { id: "ca-1-6", customerId: 1, date: "2026-01-15", startTime: "10:00", endTime: "10:45", service: "Dry Cut",        staffId: 1, staffName: "Sarah", pricePence: 3000, status: "completed" },
  { id: "ca-1-7", customerId: 1, date: "2025-12-03", startTime: "09:30", endTime: "10:30", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah", pricePence: 4500, status: "completed" },

  // Priya Khan ───────────────────────────────────────────────────────────────
  { id: "ca-2-1", customerId: 2, date: "2026-07-08", startTime: "14:00", endTime: "16:30", service: "Full Colour",    staffId: 2, staffName: "Samantha", pricePence: 8000, status: "upcoming" },
  { id: "ca-2-2", customerId: 2, date: "2026-06-10", startTime: "13:00", endTime: "15:00", service: "Highlights",     staffId: 2, staffName: "Samantha", pricePence: 9000, status: "completed" },
  { id: "ca-2-3", customerId: 2, date: "2026-04-15", startTime: "14:00", endTime: "16:00", service: "Highlights",     staffId: 2, staffName: "Samantha", pricePence: 9000, status: "completed" },
  { id: "ca-2-4", customerId: 2, date: "2026-02-12", startTime: "13:30", endTime: "16:00", service: "Full Colour",    staffId: 2, staffName: "Samantha", pricePence: 8000, status: "completed" },
  { id: "ca-2-5", customerId: 2, date: "2025-12-10", startTime: "14:00", endTime: "16:00", service: "Highlights",     staffId: 2, staffName: "Samantha", pricePence: 9000, status: "completed" },

  // Chloe Roberts ────────────────────────────────────────────────────────────
  { id: "ca-3-1", customerId: 3, date: "2026-06-25", startTime: "09:00", endTime: "09:45", service: "Dry Cut",        staffId: 3, staffName: "Chloe",    pricePence: 3000, status: "completed" },

  // Nina Wilson ──────────────────────────────────────────────────────────────
  { id: "ca-4-1", customerId: 4, date: "2026-07-15", startTime: "10:00", endTime: "13:00", service: "Balayage",       staffId: 1, staffName: "Sarah",    pricePence: 12000, status: "upcoming" },
  { id: "ca-4-2", customerId: 4, date: "2026-05-28", startTime: "10:00", endTime: "13:00", service: "Balayage",       staffId: 1, staffName: "Sarah",    pricePence: 12000, status: "completed" },
  { id: "ca-4-3", customerId: 4, date: "2026-03-10", startTime: "10:00", endTime: "13:00", service: "Balayage",       staffId: 1, staffName: "Sarah",    pricePence: 12000, status: "completed" },
  { id: "ca-4-4", customerId: 4, date: "2026-01-08", startTime: "13:00", endTime: "15:30", service: "Highlights",     staffId: 2, staffName: "Samantha", pricePence: 9000,  status: "completed" },

  // Ava Davis ────────────────────────────────────────────────────────────────
  { id: "ca-5-1", customerId: 5, date: "2026-01-15", startTime: "11:00", endTime: "12:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah",    pricePence: 4500, status: "completed" },
  { id: "ca-5-2", customerId: 5, date: "2025-09-20", startTime: "14:00", endTime: "15:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah",    pricePence: 4500, status: "completed" },
  { id: "ca-5-3", customerId: 5, date: "2025-06-14", startTime: "10:00", endTime: "10:45", service: "Dry Cut",        staffId: 3, staffName: "Chloe",    pricePence: 3000, status: "completed" },
  { id: "ca-5-4", customerId: 5, date: "2025-03-08", startTime: "09:00", endTime: "10:00", service: "Cut & Blow Dry", staffId: 1, staffName: "Sarah",    pricePence: 4500, status: "cancelled" },
];

export const DEMO_CUSTOMER_MESSAGES: CustomerMessage[] = [
  // Jessica Miller ──────────────────────────────────────────────────────────
  { id: "msg-1-1", customerId: 1, direction: "outbound", channel: "sms", content: "Hi Jessica! Your appointment is confirmed for Wednesday 18 June at 9:00am with Sarah. See you then! ✂️ — The Salon", sentAt: "2026-06-11T10:02:00Z", read: true },
  { id: "msg-1-2", customerId: 1, direction: "inbound",  channel: "sms", content: "Thanks! Looking forward to it 😊", sentAt: "2026-06-11T10:18:00Z", read: true },
  { id: "msg-1-3", customerId: 1, direction: "outbound", channel: "sms", content: "Hi Jessica, just a reminder your next appointment is Thursday 9 July at 10:00am with Sarah. Reply YES to confirm or call us on 01234 567890 to reschedule.", sentAt: "2026-06-25T09:00:00Z", read: true },
  { id: "msg-1-4", customerId: 1, direction: "inbound",  channel: "sms", content: "YES confirmed! Can't wait 👍", sentAt: "2026-06-25T09:31:00Z", read: true },

  // Priya Khan ───────────────────────────────────────────────────────────────
  { id: "msg-2-1", customerId: 2, direction: "outbound", channel: "whatsapp", content: "Hi Priya! Your highlights appointment with Samantha is confirmed for Wednesday 10 June at 1:00pm. We'll see you then! 💇‍♀️", sentAt: "2026-06-03T09:15:00Z", read: true },
  { id: "msg-2-2", customerId: 2, direction: "inbound",  channel: "whatsapp", content: "Great, thank you! Will I need a colour consultation before my next full colour?", sentAt: "2026-06-03T11:42:00Z", read: true },
  { id: "msg-2-3", customerId: 2, direction: "outbound", channel: "whatsapp", content: "No consultation needed — we have your full colour history on file! See you on the 10th 😊", sentAt: "2026-06-03T14:05:00Z", read: true },
  { id: "msg-2-4", customerId: 2, direction: "outbound", channel: "whatsapp", content: "Hi Priya! Reminder: Full Colour with Samantha — Wednesday 8 July at 2:00pm. Reply YES to confirm.", sentAt: "2026-07-01T09:00:00Z", read: true },
  { id: "msg-2-5", customerId: 2, direction: "inbound",  channel: "whatsapp", content: "YES! See you then", sentAt: "2026-07-01T10:15:00Z", read: true },

  // Chloe Roberts ────────────────────────────────────────────────────────────
  { id: "msg-3-1", customerId: 3, direction: "outbound", channel: "sms", content: "Hi Chloe! Great meeting you today. Hope you're happy with your dry cut. Book again anytime at thesalon.com or call us. 💇", sentAt: "2026-06-25T15:00:00Z", read: true },

  // Nina Wilson ──────────────────────────────────────────────────────────────
  { id: "msg-4-1", customerId: 4, direction: "outbound", channel: "sms", content: "Hi Nina! Your balayage with Sarah is confirmed for Wednesday 15 July at 10:00am. Please bring any reference photos 📸", sentAt: "2026-07-08T10:00:00Z", read: true },
  { id: "msg-4-2", customerId: 4, direction: "inbound",  channel: "sms", content: "Perfect thanks! I have a few inspo pics ready. So excited!", sentAt: "2026-07-08T12:20:00Z", read: true },

  // Ava Davis ────────────────────────────────────────────────────────────────
  { id: "msg-5-1", customerId: 5, direction: "outbound", channel: "email", content: "Hi Ava, we haven't seen you in a while! We'd love to have you back — enjoy 15% off your next visit with code WELCOME15. Valid until 31 August. Book at thesalon.com 💛", sentAt: "2026-06-01T09:00:00Z", read: true },
];

// ─── Booking preferences ──────────────────────────────────────────────────────

export interface BookingPreferences {
  preferredStylist: string;
  preferredDays: string;
  preferredTime: string;
  preferredContact: "SMS" | "WhatsApp" | "Email" | "Phone";
  reminderPreference: string;
  patchTestStatus: string;
  depositRequired: boolean;
}

export const BOOKING_PREFERENCES: Record<number, BookingPreferences> = {
  1: {
    preferredStylist:   "Sarah",
    preferredDays:      "Thursdays",
    preferredTime:      "Morning (9am – 12pm)",
    preferredContact:   "SMS",
    reminderPreference: "24 hours before",
    patchTestStatus:    "Completed — June 2025",
    depositRequired:    false,
  },
  2: {
    preferredStylist:   "Samantha",
    preferredDays:      "Wednesdays",
    preferredTime:      "Afternoon (1pm – 5pm)",
    preferredContact:   "WhatsApp",
    reminderPreference: "48 hours before",
    patchTestStatus:    "Completed — January 2026",
    depositRequired:    false,
  },
  3: {
    preferredStylist:   "No preference",
    preferredDays:      "Any",
    preferredTime:      "Any",
    preferredContact:   "SMS",
    reminderPreference: "24 hours before",
    patchTestStatus:    "Required before colour services",
    depositRequired:    false,
  },
  4: {
    preferredStylist:   "Sarah",
    preferredDays:      "Saturdays",
    preferredTime:      "Morning (9am – 12pm)",
    preferredContact:   "SMS",
    reminderPreference: "24 hours before",
    patchTestStatus:    "Completed — May 2026",
    depositRequired:    false,
  },
  5: {
    preferredStylist:   "Sarah",
    preferredDays:      "Fridays",
    preferredTime:      "Afternoon (1pm – 5pm)",
    preferredContact:   "Email",
    reminderPreference: "48 hours before",
    patchTestStatus:    "Completed — March 2024",
    depositRequired:    true,
  },
};

// ─── AI Summary placeholder data ──────────────────────────────────────────────
// Replace the record values with a real AI call when integrating.
// Signature to target: (customer: Customer, appointments: CustomerAppointment[]) => Promise<string[]>

export const AI_SUMMARY_BULLETS: Record<number, string[]> = {
  1: [
    "Prefers Sarah for all cut and colour appointments",
    "Books consistently every 5–6 weeks — highly reliable",
    "Favours Thursday morning slots",
    "Lifetime spend places her in the top 10% of clients",
    "Has never missed or cancelled an appointment",
    "VIP status — consider priority booking access",
    "Recommend introducing a seasonal treatment package next visit",
  ],
  2: [
    "Books with Samantha exclusively for colour work",
    "Typically visits every 6–8 weeks for highlights or full colour",
    "Prefers Wednesday afternoon appointments",
    "Has asked about balayage — consider a consultation offer",
    "No no-shows on record — reliable and consistent client",
    "Recommend a loyalty reward after next visit",
  ],
  3: [
    "First-time client — walk-in on 25 June 2026",
    "No stylistic preferences recorded yet",
    "Patch test required before any colour services",
    "Consider a follow-up message to encourage rebooking",
    "No appointment history to analyse yet",
    "Recommend booking a consultation to understand her hair goals",
  ],
  4: [
    "Loyal balayage client — books with Sarah every 10–12 weeks",
    "Sensitive to bleach — always monitor processing time carefully",
    "Prefers Saturday morning appointments",
    "Always brings reference photos — review before starting",
    "Olaplex treatment included every visit — upsell opportunity",
    "Recommend a toning gloss between balayage appointments",
  ],
  5: [
    "Has not booked since January 2026 — flagged as at-risk",
    "Previously a regular — 8 visits over 4 years",
    "Mentioned starting a new job; may have less flexibility",
    "A win-back offer was sent 1 June 2026 — no response yet",
    "Preferred Friday afternoon slots when active",
    "Recommend a personal follow-up call or a targeted discount",
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns appointments for a given customer, sorted newest first. */
export function getAppointmentsForCustomer(id: number): CustomerAppointment[] {
  return DEMO_CUSTOMER_APPOINTMENTS
    .filter(a => a.customerId === id)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Last completed/no-show appointment date string ("YYYY-MM-DD") or null. */
export function getLastVisitDate(id: number): string | null {
  const past = DEMO_CUSTOMER_APPOINTMENTS
    .filter(a => a.customerId === id && (a.status === "completed" || a.status === "no-show"))
    .sort((a, b) => b.date.localeCompare(a.date));
  return past[0]?.date ?? null;
}

/** Next upcoming appointment date string ("YYYY-MM-DD") or null. */
export function getNextVisitDate(id: number): string | null {
  const upcoming = DEMO_CUSTOMER_APPOINTMENTS
    .filter(a => a.customerId === id && a.status === "upcoming")
    .sort((a, b) => a.date.localeCompare(b.date));
  return upcoming[0]?.date ?? null;
}

/** Total confirmed (completed + upcoming + no-show) visit count. */
export function getTotalVisits(id: number): number {
  return DEMO_CUSTOMER_APPOINTMENTS.filter(
    a => a.customerId === id && a.status !== "cancelled",
  ).length;
}

/** Total spend across completed appointments (in pence). */
export function getTotalSpend(id: number): number {
  return DEMO_CUSTOMER_APPOINTMENTS
    .filter(a => a.customerId === id && a.status === "completed")
    .reduce((sum, a) => sum + a.pricePence, 0);
}
