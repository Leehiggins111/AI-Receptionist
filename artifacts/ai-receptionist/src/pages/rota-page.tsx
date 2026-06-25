import { useState, useEffect, useMemo } from "react";
import { format, addDays, getISOWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Copy, Check, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/layout/page-container";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useToast } from "@/hooks/use-toast";
import {
  type RotaWeek,
  type RotaStatus,
  type RotaDayEntry,
  getWeekKey,
  weekKeyToMonday,
  shiftWeekKey,
  ROTA_DAYS,
} from "@/data/rota";
import type { WorkingDay } from "@/data/staff";

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CFG: Record<RotaStatus, { label: string; className: string }> = {
  not_set: {
    label: "Not Set",
    className: "bg-muted text-muted-foreground border border-border",
  },
  draft: {
    label: "Draft",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
};

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function weekLabel(weekKey: string): string {
  const monday = weekKeyToMonday(weekKey);
  const sunday = addDays(monday, 6);
  const wn = getISOWeek(monday);
  return `W${wn} — ${format(monday, "d MMM")} – ${format(sunday, "d MMM yyyy")}`;
}

// ─── Day cell ─────────────────────────────────────────────────────────────────
function DayCell({
  entry,
  onChange,
  disabled,
  isToday,
}: {
  entry: RotaDayEntry;
  onChange: (patch: Partial<RotaDayEntry>) => void;
  disabled: boolean;
  isToday: boolean;
}) {
  return (
    <div
      className={`p-2.5 flex flex-col gap-2 border-r border-border last:border-r-0 ${
        isToday ? "bg-primary/[0.03]" : entry.enabled ? "bg-white" : "bg-muted/20"
      }`}
    >
      {/* Working toggle */}
      <div className="flex items-center gap-1.5">
        <Switch
          checked={entry.enabled}
          onCheckedChange={(v) => onChange({ enabled: v })}
          disabled={disabled}
          className="scale-[0.7] origin-left shrink-0"
        />
        <span
          className={`text-[11px] font-medium select-none ${
            entry.enabled ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {entry.enabled ? "Working" : "Day off"}
        </span>
      </div>

      {/* Time inputs — only when working */}
      {entry.enabled && (
        <div className="space-y-1">
          {/* Start – Finish */}
          <div className="flex items-center gap-0.5">
            <Input
              type="time"
              value={entry.start}
              onChange={(e) => onChange({ start: e.target.value })}
              disabled={disabled}
              className="h-6 text-[11px] px-1 py-0 flex-1 min-w-0"
            />
            <span className="text-[10px] text-muted-foreground px-0.5 shrink-0">–</span>
            <Input
              type="time"
              value={entry.end}
              onChange={(e) => onChange({ end: e.target.value })}
              disabled={disabled}
              className="h-6 text-[11px] px-1 py-0 flex-1 min-w-0"
            />
          </div>
          {/* Lunch start – Lunch end */}
          <div className="flex items-center gap-0.5">
            <span className="text-[10px] shrink-0 mr-0.5">🍽</span>
            <Input
              type="time"
              value={entry.lunchStart}
              onChange={(e) => onChange({ lunchStart: e.target.value })}
              disabled={disabled}
              className="h-6 text-[11px] px-1 py-0 flex-1 min-w-0"
            />
            <span className="text-[10px] text-muted-foreground px-0.5 shrink-0">–</span>
            <Input
              type="time"
              value={entry.lunchEnd}
              onChange={(e) => onChange({ lunchEnd: e.target.value })}
              disabled={disabled}
              className="h-6 text-[11px] px-1 py-0 flex-1 min-w-0"
            />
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
    return rotas.find((r) => r.weekKey === wk) ?? buildDefaultRota(wk, staff);
  });

  // Reload when weekKey changes
  useEffect(() => {
    const found = rotas.find((r) => r.weekKey === weekKey);
    setLocalRota(found ?? buildDefaultRota(weekKey, staff));
  }, [weekKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep rows in sync when new staff are added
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
  const status = localRota.status;
  const isConfirmed = status === "confirmed";
  const activeStaff = staff.filter((s) => s.active);

  // ── Cell update ───────────────────────────────────────────────────────────
  const updateDay = (staffId: number, day: WorkingDay, patch: Partial<RotaDayEntry>) => {
    setLocalRota((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.staffId !== staffId
          ? row
          : { ...row, days: { ...row.days, [day]: { ...row.days[day], ...patch } } },
      ),
    }));
  };

  // ── Action handlers ───────────────────────────────────────────────────────
  const handleSaveDraft = () => {
    const rota: RotaWeek = { ...localRota, status: "draft" };
    setLocalRota(rota);
    saveRota(rota);
    toast({ title: "Draft saved", description: `Rota for ${weekLabel(weekKey)} saved as draft.` });
  };

  const handleConfirm = () => {
    const rota: RotaWeek = { ...localRota, status: "confirmed" };
    setLocalRota(rota);
    saveRota(rota);
    toast({ title: "Rota confirmed ✓", description: `Staff availability is now live in the Calendar.` });
  };

  const handleCopyPrevious = () => {
    const prevKey = shiftWeekKey(weekKey, -1);
    const prevRota = rotas.find((r) => r.weekKey === prevKey);
    if (!prevRota) {
      toast({
        title: "No previous rota",
        description: "No saved rota found for the previous week.",
        variant: "destructive",
      });
      return;
    }
    setLocalRota((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => {
        const prevRow = prevRota.rows.find((r) => r.staffId === row.staffId);
        return prevRow ? { ...row, days: { ...prevRow.days } } : row;
      }),
    }));
    toast({ title: "Copied", description: "Previous week's schedule copied. Save when ready." });
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <PageContainer>
      {/* Page header */}
      <div className="flex flex-col gap-4 mb-6">
        {/* Title row */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Rota</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Plan your team's weekly working schedule.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyPrevious}
              disabled={isConfirmed}
            >
              <Copy className="h-3.5 w-3.5 mr-1.5" />
              Copy Previous Week
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveDraft}
              disabled={isConfirmed}
            >
              Save Draft
            </Button>
            <Button
              size="sm"
              onClick={handleConfirm}
              disabled={isConfirmed}
            >
              {isConfirmed ? (
                <>
                  <Check className="h-3.5 w-3.5 mr-1.5" />
                  Confirmed
                </>
              ) : (
                "Confirm Rota"
              )}
            </Button>
          </div>
        </div>

        {/* Week nav + status */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setWeekKey(shiftWeekKey(weekKey, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setWeekKey(shiftWeekKey(weekKey, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <span className="font-semibold text-base">{weekLabel(weekKey)}</span>

          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CFG[status].className}`}
          >
            {STATUS_CFG[status].label}
          </span>
        </div>
      </div>

      {/* Empty state */}
      {activeStaff.length === 0 && (
        <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-xl text-muted-foreground text-sm">
          No active staff members. Add staff first.
        </div>
      )}

      {/* Grid */}
      {activeStaff.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border shadow-sm">
          <div className="min-w-[900px]">
            {/* Day header row */}
            <div
              className="grid border-b border-border bg-muted/40"
              style={{ gridTemplateColumns: "160px repeat(7, 1fr)" }}
            >
              <div className="px-3 py-3 border-r border-border">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Staff
                </span>
              </div>
              {SHORT_DAYS.map((d, i) => {
                const dayDate = addDays(monday, i);
                const isTodayCol = format(dayDate, "yyyy-MM-dd") === todayStr;
                return (
                  <div
                    key={d}
                    className={`px-2 py-3 text-center border-r border-border last:border-r-0 ${isTodayCol ? "bg-primary/5" : ""}`}
                  >
                    <p
                      className={`text-xs font-semibold uppercase tracking-wider ${isTodayCol ? "text-primary" : "text-muted-foreground"}`}
                    >
                      {d}
                    </p>
                    <p
                      className={`text-sm font-bold mt-0.5 ${isTodayCol ? "text-primary" : "text-foreground"}`}
                    >
                      {format(dayDate, "d MMM")}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Staff rows */}
            {activeStaff.map((member, idx) => {
              const row = localRota.rows.find((r) => r.staffId === member.id);
              if (!row) return null;

              return (
                <div
                  key={member.id}
                  className={`grid border-b border-border last:border-b-0 ${
                    idx % 2 === 0 ? "bg-white" : "bg-slate-50/60"
                  }`}
                  style={{ gridTemplateColumns: "160px repeat(7, 1fr)" }}
                >
                  {/* Staff info */}
                  <div className="px-3 py-3 border-r border-border flex items-start gap-2.5">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
                      style={{ backgroundColor: member.colorHex }}
                    >
                      {member.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate leading-tight">{member.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{member.role}</p>
                    </div>
                  </div>

                  {/* Day cells */}
                  {ROTA_DAYS.map((day, i) => {
                    const dayDate = addDays(monday, i);
                    const isTodayCell = format(dayDate, "yyyy-MM-dd") === todayStr;
                    return (
                      <DayCell
                        key={day}
                        entry={row.days[day]}
                        disabled={isConfirmed}
                        isToday={isTodayCell}
                        onChange={(patch) => updateDay(member.id, day, patch)}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confirmed notice */}
      {isConfirmed && (
        <div className="mt-5 flex items-center gap-2.5 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
          <Check className="h-4 w-4 shrink-0" />
          <span>
            This rota is confirmed and locked. Staff availability is live in the Calendar.
            Use the week arrows to plan future weeks.
          </span>
        </div>
      )}

      {/* Draft notice */}
      {status === "draft" && (
        <div className="mt-5 flex items-center gap-2.5 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            This rota is a draft. Confirm it to make it live in the Calendar and enable auto-booking.
          </span>
        </div>
      )}
    </PageContainer>
  );
}
