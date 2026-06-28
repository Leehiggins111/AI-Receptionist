import { useNotifications } from "@/contexts/notifications-context";
import { formatDuration, formatPrice, buildWhatsAppMessage } from "@/data/notifications";
import type { StaffNotification } from "@/data/notifications";
import {
  X, Bell, CheckCheck, Trash2, CalendarCheck, Clock, Scissors,
  User, Banknote, StickyNote, ExternalLink, Crown, UserCheck,
  MessageCircle, Smartphone, Mail, Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

// ─── Channel badge ────────────────────────────────────────────────────────────

const CHANNEL_CFG = {
  in_app:   { label: "In-app",   Icon: Wifi,           bg: "bg-slate-100",   text: "text-slate-600"  },
  whatsapp: { label: "WhatsApp", Icon: MessageCircle,  bg: "bg-green-100",   text: "text-green-700"  },
  sms:      { label: "SMS",      Icon: Smartphone,     bg: "bg-blue-100",    text: "text-blue-700"   },
  push:     { label: "Push",     Icon: Bell,           bg: "bg-violet-100",  text: "text-violet-700" },
  email:    { label: "Email",    Icon: Mail,           bg: "bg-amber-100",   text: "text-amber-700"  },
} as const;

function ChannelTag({ channel }: { channel: keyof typeof CHANNEL_CFG }) {
  const cfg    = CHANNEL_CFG[channel] ?? CHANNEL_CFG.in_app;
  const ChanIcon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${cfg.bg} ${cfg.text}`}>
      <ChanIcon className="w-2.5 h-2.5" />
      {cfg.label}
    </span>
  );
}

// ─── Recipient badge ──────────────────────────────────────────────────────────

function RecipientBadge({ n }: { n: StaffNotification }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${n.recipientType === "owner" ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}>
      {n.recipientType === "owner"
        ? <Crown className="w-2.5 h-2.5" />
        : <UserCheck className="w-2.5 h-2.5" />}
      {n.recipientName}
    </span>
  );
}

// ─── Individual notification card ─────────────────────────────────────────────

function NotificationCard({ n, onMarkRead }: { n: StaffNotification; onMarkRead: () => void }) {
  const p      = n.payload;
  const dur    = formatDuration(p.durationMinutes);
  const price  = formatPrice(p.pricePence);
  const ago    = formatDistanceToNow(new Date(n.createdAt), { addSuffix: true });
  const isUnread = n.status === "unread";

  const depositBadge =
    p.depositStatus === "paid"     ? { label: "Deposit paid",    cls: "bg-emerald-100 text-emerald-700" }
    : p.depositStatus === "required" ? { label: "Deposit required", cls: "bg-amber-100 text-amber-700"   }
    : null;

  // Preview of what the WhatsApp message would say
  const waPreview = buildWhatsAppMessage(n, n.recipientType);

  return (
    <div
      className={`rounded-xl border transition-all ${isUnread ? "border-indigo-200 bg-indigo-50/50" : "border-slate-100 bg-white"}`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <RecipientBadge n={n} />
          <ChannelTag channel={n.channel} />
          {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />}
        </div>
        <span className="text-[10px] text-slate-400 shrink-0 mt-0.5">{ago}</span>
      </div>

      {/* Appointment detail grid */}
      <div className="px-4 pb-3 space-y-1.5">
        <p className="text-[13px] font-bold text-slate-900">
          Appointment Confirmed
        </p>

        <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1.5 text-[12px]">
          <User      className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span className="text-slate-700 font-medium">{p.customerName}</span>

          <Scissors  className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span className="text-slate-700">{p.service} with {p.staffName}</span>

          <CalendarCheck className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span className="text-slate-700 font-semibold">{p.dateLabel} · {p.timeLabel}</span>

          <Clock     className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span className="text-slate-700">{dur}</span>

          <Banknote  className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-700 font-semibold">{price}</span>
            {depositBadge && (
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${depositBadge.cls}`}>
                {depositBadge.label}
              </span>
            )}
          </div>

          {p.notes && (
            <>
              <StickyNote className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span className="text-slate-600 italic text-[11px]">{p.notes}</span>
            </>
          )}
        </div>

        {/* Future delivery preview — collapsed */}
        <details className="mt-2">
          <summary className="text-[10px] font-semibold text-slate-400 cursor-pointer hover:text-slate-600 transition-colors select-none list-none flex items-center gap-1">
            <MessageCircle className="w-3 h-3" />
            Preview message (WhatsApp / SMS)
          </summary>
          <pre className="mt-2 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 whitespace-pre-wrap leading-relaxed font-mono">
            {waPreview}
          </pre>

          {/* Delivery targets */}
          {(n.deliveryTargets.whatsapp || n.deliveryTargets.sms || n.deliveryTargets.email) ? (
            <div className="mt-2 space-y-0.5">
              {n.deliveryTargets.whatsapp && (
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <MessageCircle className="w-2.5 h-2.5 text-green-600" />
                  WhatsApp: {n.deliveryTargets.whatsapp}
                </p>
              )}
              {n.deliveryTargets.sms && (
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Smartphone className="w-2.5 h-2.5 text-blue-600" />
                  SMS: {n.deliveryTargets.sms}
                </p>
              )}
              {n.deliveryTargets.email && (
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Mail className="w-2.5 h-2.5 text-amber-600" />
                  {n.deliveryTargets.email}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1.5 text-[10px] text-slate-400 italic">
              No delivery targets configured — connect WhatsApp or SMS to send automatically.
            </p>
          )}
        </details>
      </div>

      {/* Footer actions */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-t border-slate-100">
        {isUnread && (
          <button
            onClick={onMarkRead}
            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
          >
            <CheckCheck className="w-3 h-3" />
            Mark read
          </button>
        )}
        {p.link && (
          <a
            href={p.link}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 flex items-center gap-1 transition-colors ml-auto"
          >
            <ExternalLink className="w-3 h-3" />
            View appointment
          </a>
        )}
      </div>
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notifications, unreadCount, markRead, markAllRead, clearAll } = useNotifications();

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md flex flex-col bg-white border-l border-slate-200 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-600" />
            <h2 className="text-[15px] font-bold text-slate-900">Staff Notifications</h2>
            {unreadCount > 0 && (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[11px] gap-1 text-slate-500 hover:text-indigo-700 px-2"
                onClick={markAllRead}
              >
                <CheckCheck className="w-3 h-3" />
                Mark all read
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[11px] gap-1 text-slate-400 hover:text-red-600 px-2"
                onClick={clearAll}
              >
                <Trash2 className="w-3 h-3" />
                Clear all
              </Button>
            )}
            <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 transition-colors">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-white shrink-0">
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Notifications are sent to the <strong>Salon Owner</strong> and the <strong>assigned Stylist</strong> when an appointment is confirmed.
            Connect WhatsApp or SMS in Settings to enable live delivery.
          </p>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                <Bell className="w-6 h-6 text-slate-300" />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-slate-500">No notifications yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Notifications appear here when appointments are confirmed.
                </p>
              </div>
            </div>
          ) : (
            notifications.map((n) => (
              <NotificationCard key={n.id} n={n} onMarkRead={() => markRead(n.id)} />
            ))
          )}
        </div>
      </div>
    </>
  );
}
