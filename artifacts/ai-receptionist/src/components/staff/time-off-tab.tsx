/**
 * TimeOffTab — Admin-managed availability for a staff member.
 *
 * Admin workflow:
 *   All time off added here is automatically Confirmed and immediately blocks
 *   the staff member's availability in the Rota and Calendar.
 *
 * Status model (admin UI):
 *   Confirmed — active, blocks availability
 *   Cancelled — inactive, kept for audit trail
 *
 * Future staff portal (not wired to this UI):
 *   Staff members will submit requests (Pending → Approved | Rejected) via
 *   a separate portal. The context methods approveRecord / rejectRecord are
 *   already implemented and ready to be connected.
 */

import { useState, useMemo } from "react";
import { format, parseISO } from "date-fns";
import {
  Plus, X, Pencil, Copy, Trash2, Calendar,
  Palmtree, Clock, BanIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useTimeOff } from "@/contexts/time-off-context";
import {
  type TimeOffRecord, type TimeOffType,
  TIME_OFF_COLORS, APPROVAL_CONFIG, ALL_TIME_OFF_TYPES,
  countDays, HOLIDAY_ALLOWANCE, isActiveRecord,
} from "@/data/time-off";
import type { StaffMember } from "@/data/staff";

// ─── Constants ────────────────────────────────────────────────────────────────

const TODAY = format(new Date(), "yyyy-MM-dd");

// ─── Form type ────────────────────────────────────────────────────────────────
// No approvalStatus field — admin records are always auto-confirmed on save.

interface TimeOffForm {
  type: TimeOffType;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  recurring: boolean;
  recurringPattern: "weekly" | "monthly" | "yearly";
  reason: string;
  notes: string;
}

const defaultForm = (): TimeOffForm => ({
  type: "holiday",
  startDate: TODAY,
  endDate: TODAY,
  startTime: "09:00",
  endTime: "17:00",
  allDay: true,
  recurring: false,
  recurringPattern: "weekly",
  reason: "",
  notes: "",
});

function formFromRecord(r: TimeOffRecord): TimeOffForm {
  return {
    type: r.type,
    startDate: r.startDate,
    endDate: r.endDate,
    startTime: r.startTime ?? "09:00",
    endTime: r.endTime ?? "17:00",
    allDay: r.allDay,
    recurring: r.recurring,
    recurringPattern: r.recurringPattern ?? "weekly",
    reason: r.reason ?? "",
    notes: r.notes ?? "",
  };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon, value, label, sub, color,
}: {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xl font-bold" style={{ color: color ?? "inherit" }}>{value}</span>
      </div>
      <div>
        <p className="text-xs font-semibold text-foreground">{label}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function TypeBadge({ type }: { type: TimeOffType }) {
  const c = TIME_OFF_COLORS[type];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full text-[11px] font-semibold px-2.5 py-0.5"
      style={{ backgroundColor: c.bg, color: c.text, border: `1px solid ${c.border}` }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
      {c.label}
    </span>
  );
}

function StatusBadge({ record }: { record: TimeOffRecord }) {
  const cfg = APPROVAL_CONFIG[record.approvalStatus];
  return (
    <span className={`inline-flex items-center rounded-full text-[11px] font-semibold px-2.5 py-0.5 ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function fmtDateRange(start: string, end: string): string {
  try {
    const s = format(parseISO(start), "d MMM yyyy");
    const e = format(parseISO(end), "d MMM yyyy");
    return start === end ? s : `${s} – ${e}`;
  } catch { return `${start} – ${end}`; }
}

// ─── Record card ──────────────────────────────────────────────────────────────

function RecordCard({
  record,
  onEdit,
  onDuplicate,
  onCancel,
  onDelete,
}: {
  record: TimeOffRecord;
  onEdit: () => void;
  onDuplicate: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const c = TIME_OFF_COLORS[record.type];
  const days = countDays(record.startDate, record.endDate);
  const isConfirmed = record.approvalStatus === "confirmed" || record.approvalStatus === "approved";
  const isCancelled = record.approvalStatus === "cancelled";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <div
      className={`rounded-xl border border-border bg-card overflow-hidden transition-shadow hover:shadow-sm ${isCancelled ? "opacity-55" : ""}`}
      style={{ borderLeft: `3px solid ${isCancelled ? "#9CA3AF" : c.color}` }}
    >
      <div className="px-4 py-3 space-y-2.5">
        {/* Badges */}
        <div className="flex items-start gap-2 flex-wrap">
          <TypeBadge type={record.type} />
          <StatusBadge record={record} />
          {record.recurring && (
            <span className="inline-flex items-center rounded-full text-[11px] font-medium px-2 py-0.5 bg-muted text-muted-foreground border border-border">
              ↻ {record.recurringPattern}
            </span>
          )}
        </div>

        {/* Date range + days */}
        <div>
          <p className="text-sm font-semibold text-foreground">
            {fmtDateRange(record.startDate, record.endDate)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {days === 1 ? "1 day" : `${days} days`}
            {!record.allDay && record.startTime && record.endTime &&
              ` · ${record.startTime} – ${record.endTime}`}
          </p>
        </div>

        {/* Reason */}
        {record.reason && (
          <p className="text-xs text-muted-foreground italic">"{record.reason}"</p>
        )}

        {/* Notes */}
        {record.notes && (
          <p className="text-[11px] text-muted-foreground bg-muted/50 rounded-lg px-2.5 py-1.5 line-clamp-2">
            {record.notes}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1 pt-1 border-t border-border/50 flex-wrap">
          {/* Cancel confirmation */}
          {isConfirmed && !isCancelled && (
            confirmCancel ? (
              <div className="flex items-center gap-1">
                <Button
                  size="sm" variant="ghost"
                  className="h-7 text-xs text-amber-700 hover:bg-amber-50"
                  onClick={() => { onCancel(); setConfirmCancel(false); }}
                >
                  <BanIcon className="h-3 w-3 mr-1" />Cancel time off?
                </Button>
                <Button
                  size="sm" variant="ghost"
                  className="h-7 text-xs text-muted-foreground"
                  onClick={() => setConfirmCancel(false)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Button
                size="sm" variant="ghost"
                className="h-7 text-xs gap-1 text-muted-foreground hover:text-amber-700"
                onClick={() => setConfirmCancel(true)}
              >
                <BanIcon className="h-3 w-3" />Cancel
              </Button>
            )
          )}

          <span className="flex-1" />

          <Button
            size="sm" variant="ghost"
            className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
            onClick={onEdit}
          >
            <Pencil className="h-3 w-3" />Edit
          </Button>
          <Button
            size="sm" variant="ghost"
            className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
            onClick={onDuplicate}
          >
            <Copy className="h-3 w-3" />Copy
          </Button>
          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <Button
                size="sm" variant="ghost"
                className="h-7 text-xs text-red-600 hover:bg-red-50"
                onClick={() => { onDelete(); setConfirmDelete(false); }}
              >
                Delete?
              </Button>
              <Button
                size="sm" variant="ghost"
                className="h-7 text-xs text-muted-foreground"
                onClick={() => setConfirmDelete(false)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Add / Edit dialog ────────────────────────────────────────────────────────

function TimeOffDialog({
  open,
  onClose,
  editingRecord,
  onSave,
  holidayStats,
}: {
  open: boolean;
  onClose: () => void;
  editingRecord: TimeOffRecord | null;
  onSave: (form: TimeOffForm) => void;
  holidayStats: { used: number; remaining: number; allowance: number };
}) {
  const [form, setForm] = useState<TimeOffForm>(
    editingRecord ? formFromRecord(editingRecord) : defaultForm(),
  );

  const handleOpen = () => {
    setForm(editingRecord ? formFromRecord(editingRecord) : defaultForm());
  };

  const patch = (p: Partial<TimeOffForm>) => setForm(f => ({ ...f, ...p }));

  const duration = form.startDate && form.endDate
    ? (form.allDay ? countDays(form.startDate, form.endDate) : 0.5)
    : 0;

  const remainingAfter = form.type === "holiday"
    ? holidayStats.remaining - (editingRecord?.type === "holiday" ? 0 : duration)
    : null;

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); else handleOpen(); }}>
      <DialogContent className="sm:max-w-[420px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingRecord ? "Edit Time Off" : "Add Time Off"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">

          {/* Admin note */}
          {!editingRecord && (
            <div className="flex items-start gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
              <span className="mt-0.5 shrink-0">✓</span>
              <span>
                Time off added here is <strong>automatically confirmed</strong> and immediately
                blocks availability in the Rota and Calendar.
              </span>
            </div>
          )}

          {/* Type */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_TIME_OFF_TYPES.map(t => {
                const c = TIME_OFF_COLORS[t];
                const active = form.type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => patch({ type: t })}
                    className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-all text-left"
                    style={active
                      ? { borderColor: c.color, backgroundColor: c.bg, color: c.text, boxShadow: `0 0 0 1.5px ${c.color}` }
                      : { borderColor: "#E5E7EB", color: "#6B7280" }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Start Date</Label>
              <Input
                type="date"
                value={form.startDate}
                onChange={e => patch({
                  startDate: e.target.value,
                  endDate: e.target.value > form.endDate ? e.target.value : form.endDate,
                })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">End Date</Label>
              <Input
                type="date"
                value={form.endDate}
                min={form.startDate}
                onChange={e => patch({ endDate: e.target.value })}
              />
            </div>
          </div>

          {/* Duration preview */}
          {form.startDate && form.endDate && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">
                {form.allDay
                  ? `${duration} ${duration === 1 ? "day" : "days"}`
                  : "Half day"}
              </span>
              {remainingAfter !== null && (
                <span className={remainingAfter < 0 ? "text-red-600 font-semibold" : "text-muted-foreground"}>
                  · {remainingAfter < 0
                    ? `⚠ ${Math.abs(remainingAfter)} days over allowance`
                    : `${remainingAfter} holiday days remain`}
                </span>
              )}
            </div>
          )}

          {/* All Day */}
          <div className="flex items-center gap-3">
            <Switch id="allday" checked={form.allDay} onCheckedChange={v => patch({ allDay: v })} />
            <Label htmlFor="allday" className="cursor-pointer text-sm">All day</Label>
          </div>

          {/* Partial day times */}
          {!form.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Start Time</Label>
                <Input type="time" value={form.startTime} onChange={e => patch({ startTime: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">End Time</Label>
                <Input type="time" value={form.endTime} onChange={e => patch({ endTime: e.target.value })} />
              </div>
            </div>
          )}

          {/* Recurring */}
          <div className="flex items-center gap-3">
            <Switch id="recurring" checked={form.recurring} onCheckedChange={v => patch({ recurring: v })} />
            <Label htmlFor="recurring" className="cursor-pointer text-sm">Recurring</Label>
          </div>

          {form.recurring && (
            <div className="space-y-1.5">
              <Label className="text-xs">Repeats</Label>
              <Select
                value={form.recurringPattern}
                onValueChange={v => patch({ recurringPattern: v as "weekly" | "monthly" | "yearly" })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Every week</SelectItem>
                  <SelectItem value="monthly">Every month</SelectItem>
                  <SelectItem value="yearly">Every year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Reason */}
          <div className="space-y-1.5">
            <Label className="text-xs">Reason <span className="text-muted-foreground">(optional)</span></Label>
            <Input
              placeholder="e.g. Annual leave, Family event…"
              value={form.reason}
              onChange={e => patch({ reason: e.target.value })}
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Notes <span className="text-muted-foreground">(optional)</span></Label>
            <Textarea
              placeholder="Internal notes…"
              className="resize-none min-h-[72px] text-sm"
              value={form.notes}
              onChange={e => patch({ notes: e.target.value })}
            />
          </div>

          {/*
            NOTE: Approval status is intentionally omitted from this form.
            Admin-created records are always auto-confirmed on save.
            Future: staff portal requests will show status controls here
            (Pending → Approved | Rejected workflow).
          */}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(form)}>
            {editingRecord ? "Save Changes" : "Add Time Off"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main tab ─────────────────────────────────────────────────────────────────

export function TimeOffTab({ member }: { member: StaffMember }) {
  const {
    getRecordsForStaff, saveRecord, deleteRecord,
    cancelRecord, duplicateRecord, getHolidayStats,
  } = useTimeOff();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TimeOffRecord | null>(null);

  const records = getRecordsForStaff(member.id);
  const stats   = getHolidayStats(member.id);

  const today = TODAY;
  const confirmed = records.filter(r => isActiveRecord(r));
  const upcoming  = confirmed.filter(r => r.startDate >= today);
  const past      = confirmed.filter(r => r.endDate < today);
  const cancelled = records.filter(r => r.approvalStatus === "cancelled");

  // Group all records by "Month YYYY" for timeline display
  const grouped = useMemo((): [string, TimeOffRecord[]][] => {
    const map = new Map<string, TimeOffRecord[]>();
    for (const r of records) {
      try {
        const key = format(parseISO(r.startDate), "MMMM yyyy");
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(r);
      } catch { /* skip malformed */ }
    }
    return Array.from(map.entries());
  }, [records]);

  const openAdd = () => {
    setEditingRecord(null);
    setDialogOpen(true);
  };

  const openEdit = (r: TimeOffRecord) => {
    setEditingRecord(r);
    setDialogOpen(true);
  };

  const handleSave = (form: TimeOffForm) => {
    const prevStatus = editingRecord?.approvalStatus;
    const record: TimeOffRecord = {
      id: editingRecord?.id ?? `to-${Date.now()}`,
      staffId: member.id,
      type: form.type,
      startDate: form.startDate,
      endDate: form.endDate,
      startTime: form.allDay ? undefined : form.startTime,
      endTime:   form.allDay ? undefined : form.endTime,
      allDay: form.allDay,
      recurring: form.recurring,
      recurringPattern: form.recurring ? form.recurringPattern : undefined,
      reason: form.reason.trim() || undefined,
      notes:  form.notes.trim()  || undefined,
      // Admin-created records are always confirmed immediately.
      // Future: staff portal requests will use pending/approved/rejected.
      approvalStatus: editingRecord?.approvalStatus ?? "confirmed",
      createdAt: editingRecord?.createdAt ?? new Date().toISOString(),
    };
    saveRecord(record, prevStatus);
    setDialogOpen(false);
  };

  const holidayUsedPct = Math.min(100, (stats.used / stats.allowance) * 100);

  return (
    <div className="flex flex-col gap-5 h-full">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-sm font-semibold">Time Off &amp; Availability</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Admin-managed · all records confirmed immediately
          </p>
        </div>
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />Add Time Off
        </Button>
      </div>

      {/* ── Stats ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-2 shrink-0">
        {/* Holiday allowance bar */}
        <div className="col-span-2 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Palmtree className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-semibold text-foreground">Holiday Allowance</span>
            </div>
            <span className="text-xs text-muted-foreground">
              <span className="font-bold text-foreground">{stats.used}</span> / {stats.allowance} days used
            </span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${holidayUsedPct}%`,
                backgroundColor: holidayUsedPct >= 100 ? "#EF4444" : holidayUsedPct >= 80 ? "#F97316" : "#3B82F6",
              }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1.5">
            {stats.remaining > 0
              ? `${stats.remaining} days remaining this year`
              : `No days remaining — ${Math.abs(stats.remaining)} days over allowance`}
          </p>
        </div>

        <StatCard
          icon={<Calendar className="h-3.5 w-3.5" />}
          value={upcoming.length}
          label="Upcoming"
          sub={upcoming.length > 0
            ? `Next: ${format(parseISO(upcoming[upcoming.length - 1].startDate), "d MMM")}`
            : "None scheduled"}
          color={upcoming.length > 0 ? "#3B82F6" : undefined}
        />
        <StatCard
          icon={<Clock className="h-3.5 w-3.5" />}
          value={past.length}
          label="Past this year"
          sub={cancelled.length > 0 ? `${cancelled.length} cancelled` : "All active"}
          color={past.length > 0 ? "#6B7280" : undefined}
        />
      </div>

      {/* ── Timeline ─────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto space-y-5 pb-4 min-h-0">
        {records.length === 0 && (
          <div className="flex flex-col items-center justify-center h-36 border-2 border-dashed rounded-xl text-muted-foreground gap-3">
            <Calendar className="h-8 w-8 text-muted-foreground/30" />
            <p className="text-sm">No time off recorded yet</p>
            <Button size="sm" variant="outline" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />Add Time Off
            </Button>
          </div>
        )}

        {grouped.map(([month, monthRecords]) => (
          <div key={month} className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
              {month}
            </p>
            {monthRecords.map(r => (
              <RecordCard
                key={r.id}
                record={r}
                onEdit={() => openEdit(r)}
                onDuplicate={() => duplicateRecord(r.id)}
                onCancel={() => cancelRecord(r.id)}
                onDelete={() => deleteRecord(r.id)}
              />
            ))}
          </div>
        ))}
      </div>

      {/* ── Dialog ───────────────────────────────────────────────────────────── */}
      <TimeOffDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editingRecord={editingRecord}
        onSave={handleSave}
        holidayStats={stats}
      />
    </div>
  );
}
