import { useState, useMemo, useEffect } from "react";
import {
  format, addDays, isSameDay, isToday,
  differenceInMinutes, getHours, getMinutes, parseISO,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

// ─── Calendar constants ───────────────────────────────────────────────────────
const START_HOUR = 9;
const END_HOUR = 18;
const SLOT_HEIGHT = 56; // px per 30 minutes
const TOTAL_SLOTS = (END_HOUR - START_HOUR) * 2; // 18 slots
const TOTAL_HEIGHT = TOTAL_SLOTS * SLOT_HEIGHT; // 1008px

// Labels for every half-hour line: 09:00 … 18:00
const TIME_LABELS = Array.from({ length: TOTAL_SLOTS + 1 }, (_, i) => {
  const totalMins = START_HOUR * 60 + i * 30;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});

// ─── Types ────────────────────────────────────────────────────────────────────
type ApptType = "booked" | "lunch" | "blocked";

interface Appointment {
  id: string | number;
  type: ApptType;
  start: Date;
  end: Date;
  title: string;
  subtitle?: string;
  notes?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getMondayOf(date: Date): Date {
  const d = new Date(date);
  const diff = (d.getDay() + 6) % 7; // days since Monday
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function weekDay(monday: Date, dayOffset: number, hour: number, minute = 0): Date {
  const d = new Date(monday);
  d.setDate(monday.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function timeToTop(date: Date): number {
  const mins = getHours(date) * 60 + getMinutes(date) - START_HOUR * 60;
  return (mins / 30) * SLOT_HEIGHT;
}

function durationToHeight(start: Date, end: Date): number {
  const mins = Math.max(differenceInMinutes(end, start), 30);
  return (mins / 30) * SLOT_HEIGHT;
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const APPT_STYLE: Record<ApptType, string> = {
  booked:  "bg-blue-100 border-l-[3px] border-blue-500 text-blue-900",
  lunch:   "bg-amber-50 border-l-[3px] border-amber-400 text-amber-800",
  blocked: "bg-slate-100 border-l-[3px] border-slate-400 text-slate-600",
};

// ─── Demo data ────────────────────────────────────────────────────────────────
function buildDemoAppointments(): Appointment[] {
  const m = getMondayOf(new Date());
  return [
    { id: 1,  type: "booked",  start: weekDay(m, 0,  9,  0), end: weekDay(m, 0, 10,  0), title: "Sarah M.",  subtitle: "Cut & Blow Dry" },
    { id: 2,  type: "booked",  start: weekDay(m, 0, 11,  0), end: weekDay(m, 0, 12,  0), title: "James T.",  subtitle: "Dry Cut" },
    { id: 3,  type: "lunch",   start: weekDay(m, 0, 13,  0), end: weekDay(m, 0, 14,  0), title: "Lunch Break" },
    { id: 4,  type: "booked",  start: weekDay(m, 0, 14,  0), end: weekDay(m, 0, 17,  0), title: "Emma L.",   subtitle: "Balayage" },

    { id: 5,  type: "booked",  start: weekDay(m, 1, 10,  0), end: weekDay(m, 1, 11, 30), title: "Priya K.",  subtitle: "Full Colour" },
    { id: 6,  type: "lunch",   start: weekDay(m, 1, 13,  0), end: weekDay(m, 1, 14,  0), title: "Lunch Break" },
    { id: 7,  type: "blocked", start: weekDay(m, 1, 16,  0), end: weekDay(m, 1, 18,  0), title: "Blocked" },

    { id: 8,  type: "booked",  start: weekDay(m, 2,  9, 30), end: weekDay(m, 2, 10,  0), title: "Lily H.",   subtitle: "Kids Cut" },
    { id: 9,  type: "lunch",   start: weekDay(m, 2, 13,  0), end: weekDay(m, 2, 14,  0), title: "Lunch Break" },

    { id: 10, type: "booked",  start: weekDay(m, 3,  9,  0), end: weekDay(m, 3, 11,  0), title: "Chloe R.",  subtitle: "Highlights" },
    { id: 11, type: "lunch",   start: weekDay(m, 3, 13,  0), end: weekDay(m, 3, 14,  0), title: "Lunch Break" },
    { id: 12, type: "booked",  start: weekDay(m, 3, 15,  0), end: weekDay(m, 3, 15, 30), title: "Tom B.",    subtitle: "Dry Cut" },

    { id: 13, type: "booked",  start: weekDay(m, 4, 10,  0), end: weekDay(m, 4, 11,  0), title: "Nina W.",   subtitle: "Cut & Blow Dry" },
    { id: 14, type: "lunch",   start: weekDay(m, 4, 13,  0), end: weekDay(m, 4, 14,  0), title: "Lunch Break" },

    { id: 15, type: "booked",  start: weekDay(m, 5, 10,  0), end: weekDay(m, 5, 10, 30), title: "Grace A.",  subtitle: "Kids Cut" },
    { id: 16, type: "booked",  start: weekDay(m, 5, 11,  0), end: weekDay(m, 5, 12,  0), title: "Ava D.",    subtitle: "Dry Cut" },
    { id: 17, type: "lunch",   start: weekDay(m, 5, 13,  0), end: weekDay(m, 5, 14,  0), title: "Lunch Break" },
  ];
}

// ─── Default form values ──────────────────────────────────────────────────────
const defaultApptForm = () => ({
  name: "", service: "", date: format(new Date(), "yyyy-MM-dd"),
  startTime: "09:00", duration: "60", notes: "",
});
const defaultBlockForm = () => ({
  reason: "", date: format(new Date(), "yyyy-MM-dd"),
  startTime: "09:00", endTime: "10:00",
});

// ─── Component ────────────────────────────────────────────────────────────────
export default function CalendarPage() {
  const [weekStart, setWeekStart] = useState(() => getMondayOf(new Date()));
  const [now, setNow] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>(buildDemoAppointments);

  // Mon–Sat (6 days)
  const days = useMemo(() =>
    Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  // Update current time every minute
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Current time line position (null if outside working hours)
  const nowTop = useMemo(() => {
    const h = getHours(now), m = getMinutes(now);
    if (h < START_HOUR || h >= END_HOUR) return null;
    return ((h * 60 + m - START_HOUR * 60) / 30) * SLOT_HEIGHT;
  }, [now]);

  // ── New Appointment modal ──
  const [apptOpen, setApptOpen] = useState(false);
  const [apptForm, setApptForm] = useState(defaultApptForm);

  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseISO(`${apptForm.date}T${apptForm.startTime}`);
    const end = new Date(start.getTime() + parseInt(apptForm.duration, 10) * 60_000);
    setAppointments(prev => [...prev, {
      id: Date.now(), type: "booked", start, end,
      title: apptForm.name, subtitle: apptForm.service, notes: apptForm.notes,
    }]);
    setApptOpen(false);
    setApptForm(defaultApptForm);
  };

  // ── Block Time modal ──
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockForm, setBlockForm] = useState(defaultBlockForm);

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseISO(`${blockForm.date}T${blockForm.startTime}`);
    const end = parseISO(`${blockForm.date}T${blockForm.endTime}`);
    setAppointments(prev => [...prev, {
      id: Date.now(), type: "blocked", start, end,
      title: blockForm.reason || "Blocked",
    }]);
    setBlockOpen(false);
    setBlockForm(defaultBlockForm);
  };

  const dateLabel = `${format(days[0], "d MMM")} – ${format(days[5], "d MMM yyyy")}`;

  return (
    <div className="flex flex-col h-full p-4 md:p-6 gap-3 overflow-hidden">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 flex-none">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setWeekStart(d => addDays(d, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => setWeekStart(d => addDays(d, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(getMondayOf(new Date()))}>
            Today
          </Button>
          <span className="font-semibold text-base ml-1 text-foreground">{dateLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setBlockForm(defaultBlockForm()); setBlockOpen(true); }}>
            <Ban className="h-4 w-4 mr-2" />
            Block Time
          </Button>
          <Button onClick={() => { setApptForm(defaultApptForm()); setApptOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            New Appointment
          </Button>
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="flex items-center gap-5 text-sm text-muted-foreground flex-none">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" /> Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" /> Lunch Break
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-slate-400 inline-block" /> Blocked
        </span>
      </div>

      {/* ── Calendar ── */}
      <div className="flex-1 overflow-auto rounded-xl border border-border bg-white shadow-sm min-h-0">

        {/* Day header row — sticky */}
        <div className="flex sticky top-0 z-20 bg-white border-b border-border">
          {/* Gutter above time axis */}
          <div className="w-16 shrink-0 border-r border-border" />
          {/* Day headers */}
          {days.map((day, i) => (
            <div
              key={i}
              className={`flex-1 py-2.5 text-center border-r border-border last:border-r-0 ${isToday(day) ? "bg-primary/5" : ""}`}
            >
              <div className={`text-xs font-semibold uppercase tracking-wider ${isToday(day) ? "text-primary" : "text-muted-foreground"}`}>
                {format(day, "EEE")}
              </div>
              <div className={`text-xl font-bold leading-tight mt-0.5 ${isToday(day) ? "text-primary" : "text-foreground"}`}>
                {format(day, "d")}
              </div>
            </div>
          ))}
        </div>

        {/* Grid body */}
        <div className="flex">

          {/* Time axis */}
          <div
            className="w-16 shrink-0 relative border-r border-border select-none"
            style={{ height: `${TOTAL_HEIGHT}px` }}
          >
            {TIME_LABELS.slice(0, TOTAL_SLOTS).map((label, i) => (
              <div
                key={i}
                className="absolute right-2 text-xs text-muted-foreground"
                style={{ top: `${i * SLOT_HEIGHT - 8}px`, width: "52px", textAlign: "right" }}
              >
                {/* Only show labels on the hour */}
                {i % 2 === 0 ? label : ""}
              </div>
            ))}
          </div>

          {/* Day columns — each is fully self-contained */}
          {days.map((day, di) => {
            const dayAppts = appointments.filter(a => isSameDay(a.start, day));

            return (
              <div
                key={di}
                className="flex-1 relative border-r border-border last:border-r-0"
                style={{ height: `${TOTAL_HEIGHT}px` }}
              >
                {/* Horizontal grid lines */}
                {TIME_LABELS.slice(0, TOTAL_SLOTS).map((_, i) => (
                  <div
                    key={i}
                    className={`absolute left-0 right-0 pointer-events-none border-t ${
                      i % 2 === 0 ? "border-border/50" : "border-border/20"
                    }`}
                    style={{ top: `${i * SLOT_HEIGHT}px` }}
                  />
                ))}

                {/* Current time indicator — only on today's column */}
                {isToday(day) && nowTop !== null && (
                  <div
                    className="absolute left-0 right-0 z-10 pointer-events-none"
                    style={{ top: `${nowTop}px` }}
                  >
                    <div className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full bg-red-500" />
                    <div className="border-t-2 border-red-500 w-full" />
                  </div>
                )}

                {/* Appointments — absolutely positioned within this column */}
                {dayAppts.map(appt => {
                  const top = timeToTop(appt.start);
                  const height = durationToHeight(appt.start, appt.end);

                  // Skip if outside working hours
                  if (top < 0 || top >= TOTAL_HEIGHT) return null;

                  return (
                    <div
                      key={appt.id}
                      className={`absolute rounded-md overflow-hidden cursor-pointer hover:opacity-90 transition-opacity ${APPT_STYLE[appt.type]}`}
                      style={{
                        top: `${top + 2}px`,
                        height: `${Math.max(height - 4, 20)}px`,
                        left: "4px",
                        right: "4px",
                        zIndex: 5,
                      }}
                      title={[appt.title, appt.subtitle].filter(Boolean).join(" — ")}
                    >
                      <div className="px-2 py-1 h-full overflow-hidden">
                        <p className="font-semibold text-xs leading-tight truncate">{appt.title}</p>
                        {appt.subtitle && height >= SLOT_HEIGHT && (
                          <p className="text-xs truncate opacity-75 mt-0.5">{appt.subtitle}</p>
                        )}
                        {height >= SLOT_HEIGHT * 1.5 && (
                          <p className="text-xs opacity-55 mt-0.5">
                            {format(appt.start, "HH:mm")}–{format(appt.end, "HH:mm")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── New Appointment Modal ── */}
      <Dialog open={apptOpen} onOpenChange={setApptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAppointment} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Customer Name</Label>
              <Input
                required
                placeholder="e.g. Jane Smith"
                value={apptForm.name}
                onChange={e => setApptForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Service</Label>
              <Input
                placeholder="e.g. Cut & Blow Dry"
                value={apptForm.service}
                onChange={e => setApptForm(f => ({ ...f, service: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  required
                  value={apptForm.date}
                  onChange={e => setApptForm(f => ({ ...f, date: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input
                  type="time"
                  required
                  step={1800}
                  value={apptForm.startTime}
                  onChange={e => setApptForm(f => ({ ...f, startTime: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Duration</Label>
              <Select
                value={apptForm.duration}
                onValueChange={v => setApptForm(f => ({ ...f, duration: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[30, 45, 60, 90, 120, 150, 180].map(d => (
                    <SelectItem key={d} value={String(d)}>{d} minutes</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input
                placeholder="Any notes..."
                value={apptForm.notes}
                onChange={e => setApptForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setApptOpen(false)}>Cancel</Button>
              <Button type="submit">Save Appointment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Block Time Modal ── */}
      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Block Time</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBlock} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input
                placeholder="e.g. Staff training"
                value={blockForm.reason}
                onChange={e => setBlockForm(f => ({ ...f, reason: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                required
                value={blockForm.date}
                onChange={e => setBlockForm(f => ({ ...f, date: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input
                  type="time"
                  required
                  step={1800}
                  value={blockForm.startTime}
                  onChange={e => setBlockForm(f => ({ ...f, startTime: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>End Time</Label>
                <Input
                  type="time"
                  required
                  step={1800}
                  value={blockForm.endTime}
                  onChange={e => setBlockForm(f => ({ ...f, endTime: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setBlockOpen(false)}>Cancel</Button>
              <Button type="submit">Save Blocked Time</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
