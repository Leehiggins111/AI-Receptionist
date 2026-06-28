// ─── Notification system ──────────────────────────────────────────────────────
//
// Designed for extensibility: the `deliveryTargets` and `channel` fields are
// populated now but delivery is in-app only. When WhatsApp / SMS / push are
// wired up, the same notification object drives all channels without a schema
// change.

export type NotificationChannel  = "in_app" | "whatsapp" | "sms" | "push";
export type NotificationRecipientType = "owner" | "stylist";
export type NotificationStatus   = "unread" | "read";
export type NotificationType     =
  | "appointment_confirmed"
  | "appointment_reminder"
  | "appointment_cancelled"
  | "appointment_rescheduled"
  | "new_booking_request";

// ─── Payload for appointment-related notifications ────────────────────────────
export interface AppointmentNotificationPayload {
  customerName:    string;
  service:         string;
  staffName:       string;
  staffId:         number;
  dateLabel:       string;   // e.g. "Friday 3rd July"
  timeLabel:       string;   // e.g. "2:00pm"
  durationMinutes: number;
  pricePence:      number;
  depositStatus:   "none" | "required" | "paid";
  notes:           string | null;
  appointmentId:   string | null;
  conversationId:  string | null;
  link:            string | null;  // e.g. "/calendar?appt=abc"
}

// ─── Delivery targets (populated now; used when channels go live) ─────────────
export interface NotificationDeliveryTargets {
  whatsapp?: string;   // E.164 phone number, e.g. "+447911123456"
  sms?:      string;   // E.164 phone number
  email?:    string;
  pushToken?: string;  // FCM/APNs device token
}

// ─── Core notification object ─────────────────────────────────────────────────
export interface StaffNotification {
  id:            string;
  type:          NotificationType;
  recipientType: NotificationRecipientType;
  recipientId:   string;    // "owner" or staff id as string
  recipientName: string;
  channel:       NotificationChannel;   // "in_app" until delivery is wired
  status:        NotificationStatus;
  createdAt:     string;    // ISO 8601
  readAt:        string | null;
  deliveryTargets: NotificationDeliveryTargets;
  payload:       AppointmentNotificationPayload;
  // Future: track delivery attempts for retry logic
  deliveryLog?:  { channel: NotificationChannel; attemptedAt: string; success: boolean; error?: string }[];
}

// ─── Factory — build owner + stylist notifications for a confirmed booking ────
export function buildBookingConfirmedNotifications(opts: {
  conversationId: string;
  appointmentId:  string | null;
  customerName:   string;
  service:        string;
  staffName:      string;
  staffId:        number;
  dateLabel:      string;
  timeLabel:      string;
  durationMinutes: number;
  pricePence:     number;
  depositStatus:  "none" | "required" | "paid";
  notes:          string | null;
  // Delivery targets (owner)
  ownerWhatsapp?: string;
  ownerSms?:      string;
  ownerEmail?:    string;
  // Delivery targets (stylist)
  stylistWhatsapp?: string;
  stylistSms?:      string;
  stylistEmail?:    string;
}): StaffNotification[] {
  const {
    conversationId, appointmentId, customerName, service, staffName, staffId,
    dateLabel, timeLabel, durationMinutes, pricePence, depositStatus, notes,
    ownerWhatsapp, ownerSms, ownerEmail,
    stylistWhatsapp, stylistSms, stylistEmail,
  } = opts;

  const now  = new Date().toISOString();
  const link = appointmentId ? `/calendar?appt=${appointmentId}` : `/calendar`;

  const payload: AppointmentNotificationPayload = {
    customerName, service, staffName, staffId,
    dateLabel, timeLabel, durationMinutes, pricePence,
    depositStatus, notes, appointmentId, conversationId, link,
  };

  const makeId = () => `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const ownerNotif: StaffNotification = {
    id:            makeId(),
    type:          "appointment_confirmed",
    recipientType: "owner",
    recipientId:   "owner",
    recipientName: "Salon Owner",
    channel:       "in_app",
    status:        "unread",
    createdAt:     now,
    readAt:        null,
    deliveryTargets: {
      ...(ownerWhatsapp && { whatsapp: ownerWhatsapp }),
      ...(ownerSms      && { sms:      ownerSms      }),
      ...(ownerEmail    && { email:    ownerEmail    }),
    },
    payload,
  };

  const stylistNotif: StaffNotification = {
    id:            makeId(),
    type:          "appointment_confirmed",
    recipientType: "stylist",
    recipientId:   String(staffId),
    recipientName: staffName,
    channel:       "in_app",
    status:        "unread",
    createdAt:     now,
    readAt:        null,
    deliveryTargets: {
      ...(stylistWhatsapp && { whatsapp: stylistWhatsapp }),
      ...(stylistSms      && { sms:      stylistSms      }),
      ...(stylistEmail    && { email:    stylistEmail    }),
    },
    payload,
  };

  return [ownerNotif, stylistNotif];
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatPrice(pence: number): string {
  return `£${(pence / 100).toFixed(0)}`;
}

// Build the WhatsApp message body text (ready for the API when wired)
export function buildWhatsAppMessage(
  n: StaffNotification,
  recipientType: "owner" | "stylist",
): string {
  const { payload: p } = n;
  const price    = formatPrice(p.pricePence);
  const dur      = formatDuration(p.durationMinutes);
  const deposit  = p.depositStatus === "paid"     ? "✅ Paid"
                 : p.depositStatus === "required"  ? "⚠️ Required"
                 :                                   "None";

  if (recipientType === "owner") {
    return [
      `📅 *New Appointment Confirmed*`,
      ``,
      `👤 Customer: ${p.customerName}`,
      `💇 Service: ${p.service}`,
      `👩 Stylist: ${p.staffName}`,
      `📆 Date: ${p.dateLabel}`,
      `🕐 Time: ${p.timeLabel}`,
      `⏱ Duration: ${dur}`,
      `💷 Price: ${price}`,
      `💳 Deposit: ${deposit}`,
      ...(p.notes ? [`📝 Notes: ${p.notes}`] : []),
      ...(p.link  ? [`🔗 View: ${p.link}`]   : []),
    ].join("\n");
  }

  return [
    `📅 *You have a new appointment!*`,
    ``,
    `👤 ${p.customerName}`,
    `💇 ${p.service}`,
    `📆 ${p.dateLabel} at ${p.timeLabel}`,
    `⏱ ${dur} · ${price}`,
    `💳 Deposit: ${deposit}`,
    ...(p.notes ? [`📝 ${p.notes}`] : []),
  ].join("\n");
}
