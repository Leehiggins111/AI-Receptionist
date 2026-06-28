import { useState, useEffect, useMemo } from "react";
import { format, addDays, getISOWeek } from "date-fns";
import {
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  Copy, Check, TriangleAlert, Clock, Lock, Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { PageContainer } from "@/components/layout/page-container";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useToast } from "@/hooks/use-toast";
import {
  type RotaWeek, type RotaStatus, type RotaDayEntry, type DayType,
  DAY_TYPE_CONFIG, ROTA_DAYS,
  getWeekKey, weekKeyToMonday, shiftWeekKey,
  calcDayHours, calcWeekHours,
} from "@/data/rota";
import type { WorkingDay } from "@/data/staff";

// ─── Constants ────────────────────────────────────────────────────────────────

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const STATUS_CFG: Record<RotaStatus, { label: string; cls: string }> = {
  not_set:   { label: "Not Set",   cls: "bg-muted text-muted-foreground border border-border" },
  draft:     { label: "Draft",     cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  confirmed: { label: "Published", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  published: { label: "Published", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
};

const ALL_DAY_TYPES: DayType[] = [
  "working", "day_off", "holiday", "training", "sick_leave", "custom",
];

function weekLabel(weekKey: string): string {
  const monday = weekKeyToMonday(weekKey);
  const sunday = addDays(monday, 6);
  return `W${getISOWeek(monday)} — ${format(monday, "d MMM")} – ${format(sunday, "d MMM yyyy")}`;
}

function fmtHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

// ─── Edit dialog ──────────────────────────────────────────────────────────────

interface EditTarget {
  staffId: number;
  staffName: string;
  day: WorkingDay;
  dayIndex: number;
  date: Date;
}

function EditDayDialog({
  target,
  initial,
  onSave,
  onClose,
}: {
  target: EditTarget | null;
  initial: RotaDayEntry | null;
  onSave: (staffId: number, day: WorkingDay, entry: RotaDayEntry) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<RotaDayEntry>(
    initial ?? { dayType: "working", start: "09:00", end: "18:00", lunchStart: "13:00", lunchEnd: "14:00" },
  );

  useEffect(() => {
    if (initial) setForm(initial);
  }, [initial]);

  if (!target) return null;

  const previewHours = form.dayType === "working" ? calcDayHours(form) : 0;
  const cfg = DAY_TYPE_CONFIG[form.dayType];
  const needsNote = form.dayType === "holiday" || form.dayType === "training" ||
                    form.dayType === "sick_leave" || form.dayType === "custom";

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Pencil className="h-4 w-4 text-muted-foreground" />
            {format(target.date, "EEEE d MMMM")}
            <span className="text-muted-foreground font-normal">·</span>
            <span className="text-muted-foreground font-normal">{target.staffName}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* Day type selector */}
          <div>
            <Label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">Day Type</Label>
            <div className="grid grid-cols-3 gap-2">
              {ALL_DAY_TYPES.map((dt) => {
                const c = DAY_TYPE_CONFIG[dt];
                const active = form.dayType === dt;
                return (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, dayType: dt }))}
                    className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all text-left"
                    style={
                      active
                        ? { borderColor: c.color, backgroundColor: c.bg, color: c.textColor, boxShadow: `0 0 0 1.5px ${c.color}` }
                        : { borderColor: "#E5E7EB", color: "#374151" }
                    }
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time inputs — working only */}
          {form.dayType === "working" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Start time</Label>
                  <Input type="time" value={form.start} onChange={(e) => setForm((f) => ({ ...f, start: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Finish time</Label>
                  <Input type="time" value={form.end} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Lunch start</Label>
                  <Input type="time" value={form.lunchStart} onChange={(e) => setForm((f) => ({ ...f, lunchStart: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Lunch end</Label>
                  <Input type="time" value={form.lunchEnd} onChange={(e) => setForm((f) => ({ ...f, lunchEnd: e.target.value }))} />
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-sm" style={{ color: cfg.textColor }}>
                <Clock className="h-3.5 w-3.5" />
                <span className="font-semibold">{fmtHours(previewHours)} scheduled</span>
              </div>
            </div>
          )}

          {/* Note — optional for non-working types */}
          {needsNote && (
            <div className="space-y-1.5">
              <Label className="text-xs">Note <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                placeholder={`e.g. ${form.dayType === "holiday" ? "Annual leave" : form.dayType === "training" ? "Skills training" : ""}`}
                value={form.note ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { onSave(target.staffId, target.day, form); onClose(); }}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Day card ─────────────────────────────────────────────────────────────────

function DayCard({
  entry,
  dayIndex,
  dayDate,
  isToday,
  isConfirmed,
  onClick,
}: {
  entry: RotaDayEntry;
  dayIndex: number;
  dayDate: Date;
  isToday: boolean;
  isConfirmed: boolean;
  onClick: () => void;
}) {
  const cfg = DAY_TYPE_CONFIG[entry.dayType];
  const hours = calcDayHours(entry);

  return (
    <button
      type="button"
      onClick={isConfirmed ? undefined : onClick}
      className={`relative flex flex-col gap-0 rounded-xl border-l-[3px] text-left w-full transition-all ${
        isConfirmed
          ? "cursor-default"
          : "cursor-pointer hover:shadow-md hover:-translate-y-0.5"
      } ${isToday ? "ring-2 ring-primary/20" : ""}`}
      style={{
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.color}30`,
        borderLeftColor: cfg.color,
        borderLeftWidth: "3px",
      }}
    >
      {/* Day name + date */}
      <div className="px-3 pt-3 pb-2">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {SHORT_DAYS[dayIndex]}
        </p>
        <p className={`text-lg font-bold leading-tight ${isToday ? "text-primary" : "text-foreground"}`}>
          {format(dayDate, "d")}
        </p>
        <p className="text-[10px] text-muted-foreground">{format(dayDate, "MMM")}</p>
      </div>

      {/* Divider */}
      <div className="mx-3 border-t" style={{ borderColor: `${cfg.color}30` }} />

      {/* Status + time details */}
      <div className="px-3 py-2.5 flex-1">
        {/* Status label */}
        <div className="flex items-center gap-1.5 mb-2">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
          <span className="text-xs font-semibold" style={{ color: cfg.textColor }}>{cfg.label}</span>
        </div>

        {entry.dayType === "working" ? (
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-foreground">
              {entry.start} – {entry.end}
            </div>
            <div className="text-[11px] text-muted-foreground flex items-center gap-1">
              <span>🍽</span>
              <span>{entry.lunchStart} – {entry.lunchEnd}</span>
            </div>
          </div>
        ) : entry.note ? (
          <p className="text-[11px] text-muted-foreground line-clamp-2 italic">{entry.note}</p>
        ) : null}
      </div>

      {/* Hours badge */}
      {entry.dayType === "working" && (
        <div className="px-3 pb-3">
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ backgroundColor: `${cfg.color}20`, color: cfg.textColor }}
          >
            <Clock className="h-2.5 w-2.5" />
            {fmtHours(hours)}
          </span>
        </div>
      )}

      {/* Edit hint (non-confirmed) */}
      {!isConfirmed && (
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <Pencil className="h-3 w-3 text-muted-foreground" />
        </div>
      )}

      {/* Confirmed lock */}
      {isConfirmed && (
        <div className="absolute top-2 right-2">
          <Lock className="h-3 w-3 text-muted-foreground/50" />
        </div>
      )}
    </button>
  );
}

// ─── Staff rota card ──────────────────────────────────────────────────────────

function StaffRotaCard({
  member,
  row,
  monday,
  isConfirmed,
  weekLimit,
  status,
  todayStr,
  onEditDay,
}: {
  member: { id: number; name: string; role: string; colorHex: string; active: boolean };
  row: import("@/data/rota").RotaStaffRow | undefined;
  monday: Date;
  isConfirmed: boolean;
  weekLimit: number;
  status: RotaStatus;
  todayStr: string;
  onEditDay: (staffId: number, staffName: string, day: WorkingDay, dayIndex: number, date: Date) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const weekHours = row ? calcWeekHours(row) : 0;
  const overLimit = weekHours > weekLimit;
  const statusCfg = STATUS_CFG[status];

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
      {/* Card header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/30 transition-colors text-left group"
      >
        {/* Avatar */}
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
          style={{ backgroundColor: member.colorHex }}
        >
          {member.name.charAt(0)}
        </div>

        {/* Name + role */}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm leading-tight">{member.name}</p>
          <p className="text-xs text-muted-foreground truncate">{member.role}</p>
        </div>

        {/* Mini day-type dots */}
        <div className="hidden sm:flex items-center gap-1 shrink-0">
          {ROTA_DAYS.map((day) => {
            const entry = row?.days[day];
            const c = entry ? DAY_TYPE_CONFIG[entry.dayType] : DAY_TYPE_CONFIG.day_off;
            return (
              <span
                key={day}
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: c.color }}
                title={`${SHORT_DAYS[ROTA_DAYS.indexOf(day)]}: ${c.label}`}
              />
            );
          })}
        </div>

        {/* Weekly hours */}
        <div className="text-right shrink-0 min-w-[80px]">
          <p className={`text-sm font-bold ${overLimit ? "text-red-600" : "text-foreground"}`}>
            {fmtHours(weekHours)}
            <span className="text-xs font-normal text-muted-foreground"> / {weekLimit}h</span>
          </p>
          {overLimit && (
            <p className="text-[10px] text-red-500 flex items-center justify-end gap-0.5">
              <TriangleAlert className="h-2.5 w-2.5" />Over limit
            </p>
          )}
        </div>

        {/* Rota status badge */}
        <span className={`hidden md:inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${statusCfg.cls}`}>
          {statusCfg.label}
        </span>

        {/* Expand chevron */}
        <span className="text-muted-foreground shrink-0">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {/* Expanded: day grid */}
      {expanded && row && (
        <div className="border-t border-border bg-muted/10 px-4 pt-4 pb-5">
          {/* Day labels row */}
          <div className="hidden lg:grid grid-cols-7 gap-2 mb-1.5 px-0.5">
            {DAY_LABELS.map((d) => (
              <p key={d} className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground text-center">
                {d}
              </p>
            ))}
          </div>

          {/* Day cards grid — horizontal scroll on small screens */}
          <div className="overflow-x-auto">
            <div className="grid grid-cols-7 gap-2 min-w-[700px]">
              {ROTA_DAYS.map((day, i) => {
                const dayDate = addDays(monday, i);
                const entry = row.days[day];
                const isToday = format(dayDate, "yyyy-MM-dd") === todayStr;
                return (
                  <DayCard
                    key={day}
                    entry={entry}
                    dayIndex={i}
                    dayDate={dayDate}
                    isToday={isToday}
                    isConfirmed={isConfirmed}
                    onClick={() => onEditDay(member.id, member.name, day, i, dayDate)}
                  />
                );
              })}
            </div>
          </div>

          {/* Weekly total footer */}
          <div className="mt-3.5 flex items-center gap-3 text-sm border-t border-border/50 pt-3">
            <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="text-muted-foreground">Weekly total:</span>
            <span className={`font-bold ${overLimit ? "text-red-600" : "text-emerald-600"}`}>
              {fmtHours(weekHours)}
            </span>
            <span className="text-muted-foreground text-xs">of {weekLimit}h limit</span>
            {overLimit && (
              <span className="ml-auto flex items-center gap-1 text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-full px-2.5 py-0.5">
                <TriangleAlert className="h-3 w-3" />
                {fmtHours(weekHours - weekLimit)} over limit
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RotaPage() {
  const { staff } = useStaff();
  const { rotas, saveRota, buildDefaultRota } = useRota();
  const { toast } = useToast();

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const [weekKey, setWeekKey] = useState(() => getWeekKey(new Date()));
  const [localRota, setLocalRota] = useState<RotaWeek>(() => {
    const wk = getWeekKey(new Date());
    const found = rotas.find((r) => r.weekKey === wk);
    console.log(
      "[RotaPage] useState init — weekKey:", wk,
      "| rotas in context:", rotas.length,
      "| found:", !!found,
      "| status:", found?.status ?? "—",
    );
    return found ?? buildDefaultRota(wk, staff);
  });
  const [weekLimit, setWeekLimit] = useState(40);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  // Reload when weekKey or rotas changes.
  // rotas MUST be in the dependency array — when the context loads from
  // localStorage after mount, rotas updates and we need to re-read from it.
  useEffect(() => {
    const found = rotas.find((r) => r.weekKey === weekKey);
    console.log(
      "[RotaPage] [weekKey,rotas] effect — weekKey:", weekKey,
      "| rotas:", rotas.length,
      "| found:", !!found,
      "| status:", found?.status ?? "—",
    );
    setLocalRota(found ?? buildDefaultRota(weekKey, staff));
  }, [weekKey, rotas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync new staff members into localRota
  useEffect(() => {
    setLocalRota((prev) => {
      const missing = staff.filter(
        (s) => s.active && !prev.rows.find((r) => r.staffId === s.id),
      );
      if (missing.length === 0) return prev;
      const fresh = buildDefaultRota(prev.weekKey, staff);
      const newRows = missing
        .map((s) => fresh.rows.find((r) => r.staffId === s.id)!)
        .filter(Boolean);
      return { ...prev, rows: [...prev.rows, ...newRows] };
    });
  }, [staff]); // eslint-disable-line react-hooks/exhaustive-deps

  const monday = useMemo(() => weekKeyToMonday(weekKey), [weekKey]);
  const isConfirmed = localRota.status === "confirmed" || localRota.status === "published";
  const activeStaff = staff.filter((s) => s.active);

  // Total hours across all staff (summary stat)
  const totalTeamHours = useMemo(
    () => localRota.rows.reduce((sum, row) => sum + calcWeekHours(row), 0),
    [localRota],
  );
  const staffOverLimit = useMemo(
    () => localRota.rows.filter((row) => calcWeekHours(row) > weekLimit),
    [localRota, weekLimit],
  );

  // ── Day edit ──────────────────────────────────────────────────────────────
  const editInitialEntry = useMemo(() => {
    if (!editTarget) return null;
    const row = localRota.rows.find((r) => r.staffId === editTarget.staffId);
    return row?.days[editTarget.day] ?? null;
  }, [editTarget, localRota]);

  const updateDay = (staffId: number, day: WorkingDay, entry: RotaDayEntry) => {
    setLocalRota((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.staffId !== staffId ? row : { ...row, days: { ...row.days, [day]: entry } },
      ),
    }));
  };

  // ── Top-level actions ──────────────────────────────────────────────────────
  const handleSaveDraft = () => {
    const rota: RotaWeek = { ...localRota, status: "draft" };
    setLocalRota(rota);
    saveRota(rota);
    toast({ title: "Draft saved", description: `Rota for ${weekLabel(weekKey)} saved as draft.` });
  };

  const handleConfirm = () => {
    const rota: RotaWeek = { ...localRota, status: "published" };
    setLocalRota(rota);
    saveRota(rota);
    toast({ title: "Rota published ✓", description: "Staff availability is now live in the Calendar." });
  };

  const handleCopyPrevious = () => {
    const prevKey = shiftWeekKey(weekKey, -1);
    const prevRota = rotas.find((r) => r.weekKey === prevKey);
    if (!prevRota) {
      toast({ title: "No previous rota", description: "No saved rota found for the previous week.", variant: "destructive" });
      return;
    }
    setLocalRota((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => {
        const prevRow = prevRota.rows.find((r) => r.staffId === row.staffId);
        return prevRow ? { ...row, days: { ...prevRow.days } } : row;
      }),
    }));
    toast({ title: "Copied", description: "Previous week copied. Review and save when ready." });
  };

  // ── Legend colours ────────────────────────────────────────────────────────
  const legendTypes: DayType[] = ["working", "day_off", "holiday", "training", "sick_leave", "custom"];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <PageContainer>

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 mb-6">
        {/* Title + actions */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Rota</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage your team's weekly schedules.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleCopyPrevious} disabled={isConfirmed}>
              <Copy className="h-3.5 w-3.5 mr-1.5" />
              Copy Previous Week
            </Button>
            <Button variant="outline" size="sm" onClick={handleSaveDraft} disabled={isConfirmed}>
              Save Draft
            </Button>
            <Button size="sm" onClick={handleConfirm} disabled={isConfirmed}>
              {isConfirmed ? <><Check className="h-3.5 w-3.5 mr-1.5" />Published</> : "Publish Rota"}
            </Button>
          </div>
        </div>

        {/* Week nav + status + summary stats */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Navigation */}
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekKey(shiftWeekKey(weekKey, -1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekKey(shiftWeekKey(weekKey, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <span className="font-semibold text-base">{weekLabel(weekKey)}</span>

          {/* Rota status */}
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CFG[localRota.status].cls}`}>
            {STATUS_CFG[localRota.status].label}
          </span>

          <span className="h-4 w-px bg-border hidden sm:block" />

          {/* Team hours summary */}
          <span className="text-sm text-muted-foreground hidden sm:block">
            Team total: <span className="font-semibold text-foreground">{fmtHours(totalTeamHours)}</span>
          </span>

          {staffOverLimit.length > 0 && (
            <span className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5 font-medium">
              <TriangleAlert className="h-3 w-3" />
              {staffOverLimit.length} {staffOverLimit.length === 1 ? "member" : "members"} over limit
            </span>
          )}

          {/* Weekly limit setting */}
          <div className="flex items-center gap-1.5 ml-auto">
            <Label htmlFor="week-limit" className="text-xs text-muted-foreground whitespace-nowrap">Hrs limit / week</Label>
            <Input
              id="week-limit"
              type="number"
              min={1}
              max={80}
              value={weekLimit}
              onChange={(e) => setWeekLimit(Number(e.target.value))}
              className="h-7 w-16 text-xs text-center"
            />
          </div>
        </div>
      </div>

      {/* ── Colour legend ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <span className="text-xs text-muted-foreground font-medium shrink-0">Day types:</span>
        {legendTypes.map((dt) => {
          const c = DAY_TYPE_CONFIG[dt];
          return (
            <span key={dt} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
              {c.label}
            </span>
          );
        })}
      </div>

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {activeStaff.length === 0 && (
        <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-xl text-muted-foreground text-sm">
          No active staff members. Add staff first.
        </div>
      )}

      {/* ── Staff cards ───────────────────────────────────────────────────── */}
      <div className="space-y-3">
        {activeStaff.map((member) => {
          const row = localRota.rows.find((r) => r.staffId === member.id);
          return (
            <StaffRotaCard
              key={member.id}
              member={member}
              row={row}
              monday={monday}
              isConfirmed={isConfirmed}
              weekLimit={weekLimit}
              status={localRota.status}
              todayStr={todayStr}
              onEditDay={(staffId, staffName, day, dayIndex, date) =>
                setEditTarget({ staffId, staffName, day, dayIndex, date })
              }
            />
          );
        })}
      </div>

      {/* ── Status notices ─────────────────────────────────────────────────── */}
      {isConfirmed && (
        <div className="mt-5 flex items-center gap-2.5 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
          <Check className="h-4 w-4 shrink-0" />
          <span>
            This rota is <strong>confirmed and locked</strong>. Staff availability is live in the Calendar.
            Navigate to another week to plan ahead.
          </span>
        </div>
      )}
      {localRota.status === "draft" && (
        <div className="mt-5 flex items-center gap-2.5 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            This rota is a <strong>draft</strong>. Confirm it to make it live in the Calendar.
          </span>
        </div>
      )}

      {/* ── Edit day dialog ───────────────────────────────────────────────── */}
      <EditDayDialog
        target={editTarget}
        initial={editInitialEntry}
        onSave={(staffId, day, entry) => updateDay(staffId, day, entry)}
        onClose={() => setEditTarget(null)}
      />

    </PageContainer>
  );
}
