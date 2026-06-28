import { useState, useMemo } from "react";
import { format, parseISO } from "date-fns";
import {
  Phone, Mail, Star, MessageSquare, Calendar,
  Pencil, Check, X, Sparkles, ShieldAlert, Heart,
  ClipboardList, Send, ChevronRight, Bot, TrendingUp, Activity,
  Brain, Shield, Scissors,
} from "lucide-react";
import {
  Sheet, SheetContent,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  type Customer, type CustomerAppointment, type CustomerMessage, type CustomerStatus,
  CUSTOMER_STATUS_CONFIG, APPOINTMENT_STATUS_CONFIG,
  customerAvatarColor, formatPrice,
  getAppointmentsForCustomer, DEMO_CUSTOMER_MESSAGES,
  BOOKING_PREFERENCES,
  isUpcomingStatus, isPastAppointment, isCompletedStatus, isCancelledStatus, isNoShowStatus,
} from "@/data/customers";
import {
  computeCustomerInsights, generateAiSummary, computeHealthScore, generateCustomerTags,
  generateAiMemory,
  LOYALTY_COLOURS, HEALTH_TIER_CONFIG,
  type LoyaltyTier, type AiMemoryEntry, type AiMemoryCategory,
} from "@/lib/customer-learning-engine";
import { useStaff } from "@/contexts/staff-context";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(d: string): string {
  try { return format(parseISO(d), "d MMM yyyy"); }
  catch { return d; }
}

function fmtDateShort(d: string): string {
  try { return format(parseISO(d), "d MMM"); }
  catch { return d; }
}

function fmtTime(iso: string): string {
  try { return format(parseISO(iso), "HH:mm"); }
  catch { return iso; }
}


// ─── Overview tab ─────────────────────────────────────────────────────────────

function OverviewTab({
  customer,
  onSave,
}: {
  customer: Customer;
  onSave: (updates: Partial<Customer>) => void;
}) {
  const { staff } = useStaff();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    phone: customer.phone,
    email: customer.email,
    preferredService: customer.preferredService ?? "",
    preferredStaffId: customer.preferredStaffId?.toString() ?? "",
    status: customer.status,
  });

  const preferredStaff = staff.find(s => s.id === customer.preferredStaffId);

  const handleSave = () => {
    onSave({
      phone: form.phone,
      email: form.email,
      preferredService: form.preferredService || undefined,
      preferredStaffId: form.preferredStaffId ? Number(form.preferredStaffId) : undefined,
      status: form.status as CustomerStatus,
    });
    setEditing(false);
  };

  const appts = getAppointmentsForCustomer(customer.id);

  // ── Computed stats ─────────────────────────────────────────────────────────
  const completed = appts.filter(a => isCompletedStatus(a.status));
  const totalSpend = completed.reduce((s, a) => s + a.pricePence, 0);
  const avgSpend   = completed.length > 0 ? Math.round(totalSpend / completed.length) : 0;

  const lastAppt    = completed[0] ?? null;                               // sorted newest-first
  const lastStylist = lastAppt?.staffName ?? null;
  const lastVisit   = lastAppt?.date ?? null;

  const upcomingAppt = [...appts].filter(a => isUpcomingStatus(a.status)).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;

  const noShows   = appts.filter(a => isNoShowStatus(a.status)).length;
  const allPast   = appts.filter(a => isPastAppointment(a.status)).length;
  const cancelled = appts.filter(a => isCancelledStatus(a.status)).length;
  const cancelRate = allPast > 0 ? Math.round((cancelled / allPast) * 100) : 0;

  // ── Learning engine ────────────────────────────────────────────────────────
  const customerMessages = useMemo(
    () => DEMO_CUSTOMER_MESSAGES.filter(m => m.customerId === customer.id),
    [customer.id],
  );
  const insights = useMemo(
    () => computeCustomerInsights(appts, customerMessages),
    [appts, customerMessages],
  );

  const healthScore = useMemo(
    () => computeHealthScore(
      insights,
      appts,
      BOOKING_PREFERENCES[customer.id]?.depositRequired ?? false,
    ),
    [insights, appts, customer.id],
  );

  const customerTags = useMemo(
    () => generateCustomerTags(insights, appts, customer),
    [insights, appts, customer],
  );

  const statRows: { label: string; value: string; highlight?: boolean }[] = [
    { label: "Preferred Stylist",  value: preferredStaff?.name ?? "None" },
    { label: "Last Stylist",       value: lastStylist ?? "—" },
    { label: "Last Visit",         value: lastVisit ? fmtDate(lastVisit) : "—" },
    { label: "Next Appointment",   value: upcomingAppt ? fmtDate(upcomingAppt.date) : "None" },
    { label: "Average Spend",      value: avgSpend > 0 ? formatPrice(avgSpend) : "—" },
    { label: "Lifetime Spend",     value: totalSpend > 0 ? formatPrice(totalSpend) : "—", highlight: true },
    { label: "No Shows",           value: String(noShows) },
    { label: "Cancellation Rate",  value: `${cancelRate}%` },
  ];

  return (
    <div className="space-y-5">

      {/* Health Score */}
      {(() => {
        const cfg = HEALTH_TIER_CONFIG[healthScore.tier];
        return (
          <div className={`rounded-xl border overflow-hidden ${cfg.cardBg} ${cfg.cardBorder}`}>
            <div className={`flex items-center gap-2 px-4 py-3 ${cfg.headBg}`}>
              <Activity className={`h-3.5 w-3.5 ${cfg.scoreColor} shrink-0`} />
              <p className={`text-xs font-semibold uppercase tracking-wider ${cfg.scoreColor}`}>Health Score</p>
            </div>
            <div className="px-4 pt-4 pb-4">
              {/* Score number + tier label */}
              <div className="flex items-baseline gap-3 mb-3">
                <span className={`text-5xl font-bold tabular-nums leading-none ${cfg.scoreColor}`}>
                  {healthScore.score}
                </span>
                <span className={`text-sm font-semibold ${cfg.scoreColor}`}>
                  {cfg.label} Customer
                </span>
              </div>
              {/* Progress bar */}
              <div className="w-full h-2 bg-white/70 rounded-full overflow-hidden mb-4">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${cfg.barColor}`}
                  style={{ width: `${healthScore.score}%` }}
                />
              </div>
              {/* Reason bullets */}
              <ul className="space-y-1.5">
                {healthScore.reasons.map((reason, i) => (
                  <li key={i} className={`flex items-start gap-2 text-xs leading-relaxed ${cfg.textColor}`}>
                    <span className={`mt-1.5 w-1.5 h-1.5 rounded-full ${cfg.barColor} shrink-0`} />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      })()}

      {/* Customer Snapshot */}
      <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
        <div className="px-4 py-3 bg-muted/30">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Customer Snapshot</p>
        </div>
        {statRows.map(({ label, value, highlight }, i) => (
          <div key={label} className={`flex items-center justify-between px-4 py-2.5 ${i % 2 === 0 ? "bg-muted/10" : ""}`}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-sm font-semibold ${highlight ? "text-emerald-600" : "text-foreground"}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Learning Insights */}
      {(() => {
        const fields: { label: string; key: keyof typeof insights }[] = [
          { label: "Preferred Stylist",   key: "preferredStylist" },
          { label: "Preferred Service",   key: "preferredService" },
          { label: "Preferred Day",       key: "preferredDay" },
          { label: "Preferred Time",      key: "preferredTime" },
          { label: "Booking Interval",    key: "avgBookingInterval" },
          { label: "Average Spend",       key: "avgSpend" },
          { label: "Lifetime Spend",      key: "lifetimeSpend" },
          { label: "Cancellation Rate",   key: "cancellationRate" },
          { label: "No-Show Rate",        key: "noShowRate" },
          { label: "Preferred Contact",   key: "preferredContact" },
          { label: "Loyalty Level",       key: "loyaltyLevel" },
        ];
        return (
          <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 bg-muted/30">
              <TrendingUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Learning Insights
              </p>
              <span className="ml-auto text-[10px] font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                Auto-computed
              </span>
            </div>
            {/* Rows */}
            {fields.map(({ label, key }, i) => {
              const field = insights[key];
              const confCls =
                field.confidence >= 80 ? "text-emerald-600 bg-emerald-50 border-emerald-200"
                : field.confidence >= 55 ? "text-amber-600 bg-amber-50 border-amber-200"
                : "text-slate-500 bg-slate-100 border-slate-200";
              const isLoyalty = key === "loyaltyLevel";
              const loyaltyCls = isLoyalty ? LOYALTY_COLOURS[field.value as LoyaltyTier] ?? "" : "";
              return (
                <div
                  key={key}
                  className={`flex items-start justify-between px-4 py-2.5 gap-3 ${i % 2 === 0 ? "bg-muted/10" : ""}`}
                >
                  <div className="shrink-0 pt-0.5">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    {field.confidence > 0 && (
                      <p className="text-[10px] text-muted-foreground/50 mt-0.5 leading-tight">{field.basis}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm font-semibold ${isLoyalty ? "" : "text-foreground"} ${isLoyalty ? `inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${loyaltyCls}` : ""}`}>
                      {field.value}
                    </p>
                    {field.confidence > 0 && (
                      <p className={`text-[10px] font-semibold mt-0.5 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 ${confCls}`}>
                        {field.confidence}% confidence
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* AI Summary */}
      <div className="rounded-xl border border-blue-100 bg-blue-50 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-blue-100">
          <Bot className="h-3.5 w-3.5 text-blue-500 shrink-0" />
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">AI Summary</p>
          <span className="ml-auto text-[10px] font-medium text-blue-400 bg-blue-100 rounded-full px-2 py-0.5">Preview</span>
        </div>
        <ul className="px-4 py-3 space-y-2">
          {generateAiSummary(insights, customer).map((bullet, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-blue-800 leading-relaxed">
              <span className="mt-1.5 w-1 h-1 rounded-full bg-blue-400 shrink-0" />
              {bullet}
            </li>
          ))}
        </ul>
      </div>

      {/* AI Tags */}
      {customerTags.length > 0 && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 bg-muted/30 border-b border-border">
            <Sparkles className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">AI Tags</p>
            <span className="ml-auto text-[10px] font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5">
              {customerTags.length}
            </span>
          </div>
          <div className="px-4 py-3 flex flex-wrap gap-1.5">
            {customerTags.map(tag => (
              <span
                key={tag.id}
                className={`inline-flex items-center text-[11px] font-medium px-2.5 py-1 rounded-full ${tag.classes}`}
              >
                {tag.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Booking Preferences */}
      {(() => {
        const prefs = BOOKING_PREFERENCES[customer.id];
        if (!prefs) return null;
        const rows: { label: string; value: string | React.ReactNode }[] = [
          { label: "Preferred Stylist",   value: prefs.preferredStylist },
          { label: "Preferred Days",      value: prefs.preferredDays },
          { label: "Preferred Time",      value: prefs.preferredTime },
          { label: "Preferred Contact",   value: prefs.preferredContact },
          { label: "Reminders",           value: prefs.reminderPreference },
          { label: "Patch Test Status",   value: prefs.patchTestStatus },
          {
            label: "Deposit Required",
            value: (
              <span className={`inline-flex items-center rounded-full text-[11px] font-semibold px-2 py-0.5 ${
                prefs.depositRequired
                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              }`}>
                {prefs.depositRequired ? "Yes" : "No"}
              </span>
            ),
          },
        ];
        return (
          <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
            <div className="px-4 py-3 bg-muted/30">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Booking Preferences</p>
            </div>
            {rows.map(({ label, value }, i) => (
              <div key={label} className={`flex items-center justify-between px-4 py-2.5 ${i % 2 === 0 ? "bg-muted/10" : ""}`}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-semibold text-foreground text-right">{value}</p>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Contact & preferences */}
      <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Details</p>
          {editing ? (
            <div className="flex gap-1.5">
              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-muted-foreground" onClick={() => setEditing(false)}>
                <X className="h-3 w-3" />Cancel
              </Button>
              <Button size="sm" className="h-7 text-xs gap-1" onClick={handleSave}>
                <Check className="h-3 w-3" />Save
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground" onClick={() => setEditing(true)}>
              <Pencil className="h-3 w-3" />Edit
            </Button>
          )}
        </div>

        {/* Fields */}
        {[
          {
            icon: <Phone className="h-3.5 w-3.5" />,
            label: "Phone",
            view: customer.phone,
            edit: <input
              type="tel"
              className="w-full text-sm border rounded-md px-2.5 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
            />,
          },
          {
            icon: <Mail className="h-3.5 w-3.5" />,
            label: "Email",
            view: customer.email,
            edit: <input
              type="email"
              className="w-full text-sm border rounded-md px-2.5 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            />,
          },
          {
            icon: <Star className="h-3.5 w-3.5" />,
            label: "Preferred staff",
            view: preferredStaff
              ? <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: preferredStaff.colorHex }} />
                  {preferredStaff.name} — {preferredStaff.role}
                </span>
              : "No preference",
            edit: <select
              className="w-full text-sm border rounded-md px-2.5 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.preferredStaffId}
              onChange={e => setForm(f => ({ ...f, preferredStaffId: e.target.value }))}
            >
              <option value="">No preference</option>
              {staff.filter(s => s.active).map(s => (
                <option key={s.id} value={s.id}>{s.name} — {s.role}</option>
              ))}
            </select>,
          },
          {
            icon: <Sparkles className="h-3.5 w-3.5" />,
            label: "Preferred service",
            view: customer.preferredService ?? "Not set",
            edit: <input
              type="text"
              className="w-full text-sm border rounded-md px-2.5 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="e.g. Cut & Blow Dry"
              value={form.preferredService}
              onChange={e => setForm(f => ({ ...f, preferredService: e.target.value }))}
            />,
          },
          {
            icon: <ChevronRight className="h-3.5 w-3.5" />,
            label: "Status",
            view: (
              <span className={`inline-flex items-center rounded-full text-[11px] font-semibold px-2 py-0.5 ${CUSTOMER_STATUS_CONFIG[customer.status].cls}`}>
                {CUSTOMER_STATUS_CONFIG[customer.status].label}
              </span>
            ),
            edit: <select
              className="w-full text-sm border rounded-md px-2.5 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value as CustomerStatus }))}
            >
              {(["active", "new", "vip", "inactive"] as CustomerStatus[]).map(s => (
                <option key={s} value={s}>{CUSTOMER_STATUS_CONFIG[s].label}</option>
              ))}
            </select>,
          },
        ].map(({ icon, label, view, edit }) => (
          <div key={label} className="flex items-start gap-3 px-4 py-3">
            <span className="text-muted-foreground mt-0.5 shrink-0">{icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
              {editing ? edit : (
                <p className="text-sm text-foreground">{view}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Appointment history tab ──────────────────────────────────────────────────

function AppointmentHistoryTab({ customer }: { customer: Customer }) {
  const appts = getAppointmentsForCustomer(customer.id);
  const upcoming = appts.filter(a => isUpcomingStatus(a.status));
  const past     = appts.filter(a => isPastAppointment(a.status));

  const ApptCard = ({ a }: { a: CustomerAppointment }) => {
    const cfg = APPOINTMENT_STATUS_CONFIG[a.status];
    return (
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground/20 transition-colors">
        <div className="shrink-0 text-center mt-0.5">
          <p className="text-xs font-bold text-foreground leading-none">{format(parseISO(a.date), "d")}</p>
          <p className="text-[10px] text-muted-foreground leading-none mt-0.5">{format(parseISO(a.date), "MMM")}</p>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground">{a.service}</p>
            <span className={`inline-flex items-center rounded-full text-[10px] font-semibold px-2 py-0.5 ${cfg.cls}`}>
              {cfg.label}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {a.startTime}–{a.endTime} · {a.staffName}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold text-foreground">{formatPrice(a.pricePence)}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {upcoming.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Upcoming</p>
          {upcoming.map(a => <ApptCard key={a.id} a={a} />)}
        </div>
      )}
      {past.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Past appointments</p>
          {past.map(a => <ApptCard key={a.id} a={a} />)}
        </div>
      )}
      {appts.length === 0 && (
        <div className="flex flex-col items-center justify-center h-40 border-2 border-dashed rounded-xl text-muted-foreground gap-2">
          <Calendar className="h-7 w-7 text-muted-foreground/30" />
          <p className="text-sm">No appointments yet</p>
        </div>
      )}
    </div>
  );
}

// ─── Notes tab ────────────────────────────────────────────────────────────────

function NotesTab({
  customer,
  onSave,
}: {
  customer: Customer;
  onSave: (updates: Partial<Customer>) => void;
}) {
  const [notes, setNotes] = useState({
    internalNotes:   customer.internalNotes   ?? "",
    hairColourNotes: customer.hairColourNotes ?? "",
    allergies:       customer.allergies       ?? "",
    preferences:     customer.preferences     ?? "",
  });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    onSave(notes);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const noteFields = [
    { key: "internalNotes"   as const, label: "Internal Notes", icon: <ClipboardList className="h-3.5 w-3.5" />, placeholder: "Admin-only notes about this customer…" },
    { key: "hairColourNotes" as const, label: "Hair & Colour Notes", icon: <Sparkles className="h-3.5 w-3.5" />, placeholder: "Hair type, colour history, techniques used…" },
    { key: "allergies"       as const, label: "Allergies & Sensitivities", icon: <ShieldAlert className="h-3.5 w-3.5" />, placeholder: "Known allergies, patch test results…" },
    { key: "preferences"     as const, label: "Preferences", icon: <Heart className="h-3.5 w-3.5" />, placeholder: "Day/time preferences, drinks, dislikes…" },
  ];

  return (
    <div className="space-y-4">
      {noteFields.map(({ key, label, icon, placeholder }) => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">{icon}</span>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          </div>
          <Textarea
            className="resize-none text-sm min-h-[80px]"
            placeholder={placeholder}
            value={notes[key]}
            onChange={e => setNotes(n => ({ ...n, [key]: e.target.value }))}
          />
        </div>
      ))}
      <div className="flex justify-end pt-1">
        <Button size="sm" onClick={handleSave} className="gap-1.5">
          {saved ? <><Check className="h-3.5 w-3.5" />Saved!</> : <><Check className="h-3.5 w-3.5" />Save Notes</>}
        </Button>
      </div>
    </div>
  );
}

// ─── AI Memory tab ────────────────────────────────────────────────────────────

const MEMORY_CATEGORY_META: Record<AiMemoryCategory, { label: string; icon: React.ReactNode }> = {
  stylist:       { label: "Stylist",           icon: <Scissors className="h-3.5 w-3.5" /> },
  booking:       { label: "Booking Patterns",  icon: <Calendar className="h-3.5 w-3.5" /> },
  service:       { label: "Services",          icon: <Sparkles className="h-3.5 w-3.5" /> },
  spend:         { label: "Spend",             icon: <TrendingUp className="h-3.5 w-3.5" /> },
  behaviour:     { label: "Behaviour",         icon: <Activity className="h-3.5 w-3.5" /> },
  communication: { label: "Communication",     icon: <MessageSquare className="h-3.5 w-3.5" /> },
};

function confidenceStyle(c: number): string {
  if (c >= 80) return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (c >= 65) return "bg-blue-50 text-blue-700 border border-blue-200";
  if (c >= 50) return "bg-amber-50 text-amber-700 border border-amber-200";
  return "bg-slate-100 text-slate-500 border border-slate-200";
}

function confidenceLabel(c: number): string {
  if (c >= 88) return "Very high";
  if (c >= 72) return "High";
  if (c >= 55) return "Moderate";
  return "Learning…";
}

function AiMemoryTab({ customer }: { customer: Customer }) {
  const appts = getAppointmentsForCustomer(customer.id);
  const msgs  = DEMO_CUSTOMER_MESSAGES.filter(m => m.customerId === customer.id);
  const insights = useMemo(() => computeCustomerInsights(appts, msgs), [appts, msgs]);
  const memory   = useMemo(() => generateAiMemory(insights, appts, msgs), [insights, appts, msgs]);

  // Group by category, preserving confidence-desc order within each group
  const grouped = useMemo(() => {
    const order: AiMemoryCategory[] = [
      "stylist", "booking", "service", "spend", "behaviour", "communication",
    ];
    const map = new Map<AiMemoryCategory, AiMemoryEntry[]>();
    for (const cat of order) map.set(cat, []);
    for (const e of memory) map.get(e.category)?.push(e);
    return order.map(cat => ({ cat, entries: map.get(cat)! })).filter(g => g.entries.length > 0);
  }, [memory]);

  return (
    <div className="space-y-5">

      {/* Protection notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <Shield className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-[12px] font-semibold text-amber-800 leading-snug">Medical &amp; allergy information is never auto-modified</p>
          <p className="text-[11px] text-amber-700 mt-0.5 leading-snug">AI Memory only learns from appointment patterns and messages. All clinical notes stay in the Notes tab under your full control.</p>
        </div>
      </div>

      {memory.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 border-2 border-dashed rounded-xl text-muted-foreground gap-2">
          <Brain className="h-7 w-7 text-muted-foreground/30" />
          <p className="text-sm">Not enough data yet</p>
          <p className="text-xs text-muted-foreground/70">AI Memory builds automatically after a few visits</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ cat, entries }) => {
            const meta = MEMORY_CATEGORY_META[cat];
            return (
              <div key={cat}>
                {/* Category header */}
                <div className="flex items-center gap-1.5 text-muted-foreground mb-2">
                  {meta.icon}
                  <p className="text-[11px] font-semibold uppercase tracking-wider">{meta.label}</p>
                </div>

                {/* Entries */}
                <div className="space-y-2">
                  {entries.map(e => (
                    <div
                      key={e.id}
                      className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground/20 transition-colors"
                    >
                      <span className="text-base shrink-0 mt-0.5">{e.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground leading-snug">{e.fact}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">{e.basis}</p>
                      </div>
                      <div className="shrink-0 text-right flex flex-col items-end gap-1">
                        <span className={`inline-flex items-center rounded-full text-[10px] font-bold px-2 py-0.5 tabular-nums ${confidenceStyle(e.confidence)}`}>
                          {e.confidence}%
                        </span>
                        <span className="text-[10px] text-muted-foreground">{confidenceLabel(e.confidence)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Footer */}
          <p className="text-[11px] text-muted-foreground/60 text-center pb-1">
            AI Memory updates automatically as new appointments are completed
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Messages tab ─────────────────────────────────────────────────────────────

const CHANNEL_LABEL: Record<CustomerMessage["channel"], string> = {
  sms:      "SMS",
  whatsapp: "WhatsApp",
  email:    "Email",
};

function MessagesTab({ customer }: { customer: Customer }) {
  const messages = DEMO_CUSTOMER_MESSAGES.filter(m => m.customerId === customer.id);
  const [draft, setDraft] = useState("");

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 border-2 border-dashed rounded-xl text-muted-foreground gap-2">
        <MessageSquare className="h-7 w-7 text-muted-foreground/30" />
        <p className="text-sm">No messages yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Thread */}
      <div className="space-y-3">
        {messages.map(msg => {
          const isOut = msg.direction === "outbound";
          return (
            <div key={msg.id} className={`flex flex-col ${isOut ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isOut
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-muted text-foreground rounded-bl-sm"
                }`}
              >
                {msg.content}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 px-1">
                {CHANNEL_LABEL[msg.channel]} · {format(parseISO(msg.sentAt), "d MMM, HH:mm")}
              </p>
            </div>
          );
        })}
      </div>

      {/* Reply bar */}
      <div className="flex gap-2 pt-2 border-t border-border mt-1">
        <input
          type="text"
          className="flex-1 text-sm border rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          placeholder="Type a message…"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") setDraft(""); }}
        />
        <Button size="sm" className="h-9 px-3 gap-1.5 shrink-0" onClick={() => setDraft("")}>
          <Send className="h-3.5 w-3.5" />Send
        </Button>
      </div>
    </div>
  );
}

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface Props {
  customer: Customer | null;
  onClose: () => void;
  onSave: (updated: Customer) => void;
}

export function CustomerSheet({ customer, onClose, onSave }: Props) {
  const [tab, setTab] = useState("overview");

  const handlePartialSave = (updates: Partial<Customer>) => {
    if (!customer) return;
    onSave({ ...customer, ...updates });
  };

  if (!customer) return null;

  const cfg  = CUSTOMER_STATUS_CONFIG[customer.status];
  const color = customerAvatarColor(customer.id);
  const initials = customer.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <Sheet open={!!customer} onOpenChange={o => { if (!o) onClose(); }}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[520px] p-0 flex flex-col overflow-hidden"
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-start gap-4">
            {/* Avatar */}
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-bold shrink-0 shadow-sm"
              style={{ backgroundColor: color }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-foreground leading-tight">{customer.name}</h2>
                <span className={`inline-flex items-center rounded-full text-[11px] font-semibold px-2.5 py-0.5 ${cfg.cls}`}>
                  {cfg.label}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{customer.phone}</span>
                <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{customer.email}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Tabs ───────────────────────────────────────────────────────── */}
        <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="shrink-0 rounded-none border-b border-border bg-transparent h-10 px-6 justify-start gap-0 w-full">
            {[
              { value: "overview", label: "Profile" },
              { value: "history",  label: "Appointments" },
              { value: "memory",   label: "AI Memory" },
              { value: "notes",    label: "Notes" },
              { value: "messages", label: "Messages" },
            ].map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none h-10 px-4 text-sm font-medium"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto">
            <TabsContent value="overview" className="p-6 m-0">
              <OverviewTab customer={customer} onSave={handlePartialSave} />
            </TabsContent>
            <TabsContent value="history" className="p-6 m-0">
              <AppointmentHistoryTab customer={customer} />
            </TabsContent>
            <TabsContent value="memory" className="p-6 m-0">
              <AiMemoryTab customer={customer} />
            </TabsContent>
            <TabsContent value="notes" className="p-6 m-0">
              <NotesTab customer={customer} onSave={handlePartialSave} />
            </TabsContent>
            <TabsContent value="messages" className="p-6 m-0">
              <MessagesTab customer={customer} />
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
