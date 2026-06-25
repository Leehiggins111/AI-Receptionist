import { useState, useMemo, useEffect } from "react";
import {
  format, addDays, addMonths,
  isSameDay, isToday, isSameMonth,
  startOfWeek, endOfWeek, startOfMonth, endOfMonth,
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
import { useGetBusinessProfile } from "@workspace/api-client-react";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useTimeOff } from "@/contexts/time-off-context";
import { useAvailability } from "@/hooks/use-availability";
import { getWeekKey } from "@/data/rota";
import type { WorkingDay } from "@/data/staff";

// ─── Constants ─────────────────────────────────────────────────────────────
const SLOT_HEIGHT = 56; // px per 30 min
const DAY_KEYS: WorkingDay[] = [
  "sunday","monday","tuesday","wednesday","thursday","friday","saturday",
];

// ─── Types ─────────────────────────────────────────────────────────────────
type ApptType = "booked" | "lunch" | "blocked";
type ApptStatus = "upcoming" | "completed" | "cancelled";

interface Appointment {
  id: string | number;
  type: ApptType;
  status: ApptStatus;
  staffId?: number;
  start: Date;
  end: Date;
  title: string;
  subtitle?: string;
  price?: number;
  notes?: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────
function getMondayOf(date: Date): Date {
  const d = new Date(date);
  const diff = (d.getDay() + 6) % 7;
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

function timeStringToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function parseHours(str?: string | null): { open: number; close: number } | null {
  if (!str) return null;
  const parts = str.split("-");
  if (parts.length !== 2) return null;
  const toMins = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  return { open: toMins(parts[0]), close: toMins(parts[1]) };
}

function dayHours(
  oh: Record<string, string | null | undefined> | undefined | null,
  date: Date,
): { open: number; close: number } {
  const key = DAY_KEYS[date.getDay()];
  return parseHours(oh?.[key]) ?? { open: 9 * 60, close: 18 * 60 };
}

// ─── Demo appointments ─────────────────────────────────────────────────────
function buildDemoAppointments(): Appointment[] {
  const m = getMondayOf(new Date());
  return [
    // TUESDAY — Sarah (1) + Chloe (3)
    { id:1,  type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,1,9,0),   end:weekDay(m,1,10,0),  title:"Sarah M.",   subtitle:"Cut & Blow Dry",   price:45  },
    { id:2,  type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,1,11,0),  end:weekDay(m,1,12,0),  title:"James T.",   subtitle:"Dry Cut",           price:30  },
    { id:3,  type:"lunch",   status:"upcoming", staffId:1, start:weekDay(m,1,13,0),  end:weekDay(m,1,14,0),  title:"Lunch Break" },
    { id:4,  type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,1,14,0),  end:weekDay(m,1,17,0),  title:"Emma L.",    subtitle:"Balayage",          price:120 },
    { id:5,  type:"booked",  status:"upcoming", staffId:3, start:weekDay(m,1,10,0),  end:weekDay(m,1,10,30), title:"Grace A.",   subtitle:"Kids Cut",          price:20  },
    { id:6,  type:"lunch",   status:"upcoming", staffId:3, start:weekDay(m,1,13,0),  end:weekDay(m,1,14,0),  title:"Lunch Break" },
    // WEDNESDAY — Samantha (2)
    { id:7,  type:"booked",  status:"upcoming", staffId:2, start:weekDay(m,2,10,0),  end:weekDay(m,2,12,0),  title:"Sophia B.",  subtitle:"Colour Correction", price:150 },
    { id:8,  type:"lunch",   status:"upcoming", staffId:2, start:weekDay(m,2,13,0),  end:weekDay(m,2,14,0),  title:"Lunch Break" },
    // THURSDAY — Sarah (1) + Samantha (2) + Chloe (3)
    { id:9,  type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,3,9,0),   end:weekDay(m,3,10,0),  title:"Jessica M.", subtitle:"Cut & Blow Dry",   price:45  },
    { id:10, type:"lunch",   status:"upcoming", staffId:1, start:weekDay(m,3,13,0),  end:weekDay(m,3,14,0),  title:"Lunch Break" },
    { id:11, type:"booked",  status:"upcoming", staffId:2, start:weekDay(m,3,9,0),   end:weekDay(m,3,11,0),  title:"Chloe R.",   subtitle:"Highlights",        price:90  },
    { id:12, type:"lunch",   status:"upcoming", staffId:2, start:weekDay(m,3,13,0),  end:weekDay(m,3,14,0),  title:"Lunch Break" },
    { id:13, type:"booked",  status:"upcoming", staffId:3, start:weekDay(m,3,15,0),  end:weekDay(m,3,15,30), title:"Tom B.",     subtitle:"Dry Cut",           price:30  },
    { id:14, type:"lunch",   status:"upcoming", staffId:3, start:weekDay(m,3,13,0),  end:weekDay(m,3,14,0),  title:"Lunch Break" },
    // FRIDAY — Sarah (1) + Samantha (2) + Chloe (3)
    { id:15, type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,4,10,0),  end:weekDay(m,4,11,0),  title:"Nina W.",    subtitle:"Cut & Blow Dry",   price:45  },
    { id:16, type:"lunch",   status:"upcoming", staffId:1, start:weekDay(m,4,13,0),  end:weekDay(m,4,14,0),  title:"Lunch Break" },
    { id:17, type:"booked",  status:"upcoming", staffId:2, start:weekDay(m,4,11,0),  end:weekDay(m,4,12,30), title:"Priya K.",   subtitle:"Full Colour",       price:85  },
    { id:18, type:"lunch",   status:"upcoming", staffId:2, start:weekDay(m,4,13,0),  end:weekDay(m,4,14,0),  title:"Lunch Break" },
    { id:19, type:"booked",  status:"upcoming", staffId:3, start:weekDay(m,4,9,30),  end:weekDay(m,4,10,0),  title:"Lily H.",    subtitle:"Kids Cut",          price:20  },
    { id:20, type:"lunch",   status:"upcoming", staffId:3, start:weekDay(m,4,13,0),  end:weekDay(m,4,14,0),  title:"Lunch Break" },
    // SATURDAY — Sarah (1) + Samantha (2)
    { id:21, type:"booked",  status:"upcoming", staffId:1, start:weekDay(m,5,11,0),  end:weekDay(m,5,12,0),  title:"Ava D.",     subtitle:"Dry Cut",           price:30  },
    { id:22, type:"lunch",   status:"upcoming", staffId:1, start:weekDay(m,5,13,0),  end:weekDay(m,5,14,0),  title:"Lunch Break" },
    { id:23, type:"booked",  status:"upcoming", staffId:2, start:weekDay(m,5,10,0),  end:weekDay(m,5,11,30), title:"Olivia H.",  subtitle:"Full Colour",       price:85  },
    { id:24, type:"lunch",   status:"upcoming", staffId:2, start:weekDay(m,5,13,0),  end:weekDay(m,5,14,0),  title:"Lunch Break" },
    { id:25, type:"blocked", status:"upcoming", staffId:2, start:weekDay(m,5,16,0),  end:weekDay(m,5,18,0),  title:"Blocked" },
  ];
}

// ─── Card styling ──────────────────────────────────────────────────────────
function getCardBg(type: ApptType, status: ApptStatus): string {
  if (status === "completed") return "bg-emerald-50 text-emerald-900";
  switch (type) {
    case "booked":  return "bg-blue-50 text-blue-900";
    case "lunch":   return "bg-amber-50 text-amber-800";
    case "blocked": return "bg-slate-100 text-slate-600";
  }
}

// ─── Default forms ─────────────────────────────────────────────────────────
const defaultApptForm = () => ({
  staffId: "", name: "", service: "",
  date: format(new Date(), "yyyy-MM-dd"), startTime: "09:00",
  duration: "60", notes: "",
});
const defaultBlockForm = () => ({
  staffId: "", reason: "",
  date: format(new Date(), "yyyy-MM-dd"), startTime: "09:00", endTime: "10:00",
});

// ─── Component ─────────────────────────────────────────────────────────────
export default function CalendarPage() {
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { isOnApprovedLeave } = useTimeOff();
  const { check: checkSlot } = useAvailability();
  const { data: profile } = useGetBusinessProfile();

  const [view, setView] = useState<"day" | "week" | "month">("day");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>(buildDemoAppointments);
  const [staffFilter, setStaffFilter] = useState<number | "all">("all");
  const [now, setNow] = useState(new Date());
  const [apptOpen, setApptOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [apptForm, setApptForm] = useState(defaultApptForm);
  const [blockForm, setBlockForm] = useState(defaultBlockForm);

  // ── Derived ────────────────────────────────────────────────────────────
  const weekStart = useMemo(
    () => startOfWeek(currentDate, { weekStartsOn: 1 }),
    [currentDate],
  );
  const weekDays = useMemo(
    () => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const monthGrid = useMemo(() => {
    const ms = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const me = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = ms;
    while (d <= me) { days.push(new Date(d)); d = addDays(d, 1); }
    return days;
  }, [currentDate]);

  const timeRange = useMemo(() => {
    const oh = profile?.openingHours as Record<string, string | null | undefined> | undefined;
    if (view === "day") {
      const dayKey = DAY_KEYS[currentDate.getDay()];
      const wk = getWeekKey(currentDate);
      const confirmedRota = rotas.find(r => r.weekKey === wk && r.status === "confirmed");

      if (confirmedRota) {
        const rotaRows = confirmedRota.rows.filter(row => {
          const s = staff.find(s => s.id === row.staffId);
          return s?.active && row.days[dayKey]?.dayType === "working";
        });
        if (rotaRows.length > 0) {
          return {
            open:  Math.min(...rotaRows.map(r => timeStringToMins(r.days[dayKey].start))),
            close: Math.max(...rotaRows.map(r => timeStringToMins(r.days[dayKey].end))),
          };
        }
      } else {
        const dayStaff = staff.filter(s => s.active && s.workingDays.includes(dayKey));
        if (dayStaff.length > 0) {
          return {
            open:  Math.min(...dayStaff.map(s => timeStringToMins(s.workingHoursStart))),
            close: Math.max(...dayStaff.map(s => timeStringToMins(s.workingHoursEnd))),
          };
        }
      }
      return dayHours(oh, currentDate);
    }
    const ranges = weekDays.map(d => dayHours(oh, d));
    return {
      open:  Math.min(...ranges.map(r => r.open)),
      close: Math.max(...ranges.map(r => r.close)),
    };
  }, [view, currentDate, staff, weekDays, profile, rotas]);

  const timeSlots = useMemo(() => {
    const slots: number[] = [];
    for (let m = timeRange.open; m < timeRange.close; m += 30) slots.push(m);
    return slots;
  }, [timeRange]);

  const totalHeight = (timeRange.close - timeRange.open) / 30 * SLOT_HEIGHT;

  const nowTop = useMemo(() => {
    const mins = getHours(now) * 60 + getMinutes(now);
    if (mins <= timeRange.open || mins >= timeRange.close) return null;
    return (mins - timeRange.open) / 30 * SLOT_HEIGHT;
  }, [now, timeRange]);

  const workingStaff = useMemo(() => {
    const dayKey = DAY_KEYS[currentDate.getDay()];
    const dateStr = format(currentDate, "yyyy-MM-dd");
    const wk = getWeekKey(currentDate);
    const confirmedRota = rotas.find(r => r.weekKey === wk && r.status === "confirmed");

    let base: typeof staff;
    if (confirmedRota) {
      base = staff.filter(s => {
        if (!s.active) return false;
        const row = confirmedRota.rows.find(r => r.staffId === s.id);
        return (row?.days[dayKey]?.dayType ?? "day_off") === "working";
      });
    } else {
      base = staff.filter(s => s.active && s.workingDays.includes(dayKey));
    }
    // Exclude staff on approved time off
    return base.filter(s => !isOnApprovedLeave(s.id, dateStr));
  }, [staff, currentDate, rotas, isOnApprovedLeave]);

  const activeStaff = staff.filter(s => s.active);

  const getStaffById = (id?: number) =>
    id !== undefined ? staff.find(s => s.id === id) : undefined;

  // Booking: flag if selected week has no confirmed rota
  // Compute appointment end time from startTime + duration (minutes)
  const apptEndTime = useMemo(() => {
    if (!apptForm.startTime || !apptForm.duration) return "";
    const [h, m] = apptForm.startTime.split(":").map(Number);
    const total = h * 60 + m + parseInt(apptForm.duration, 10);
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }, [apptForm.startTime, apptForm.duration]);

  // Full availability check via the engine (runs whenever form fields change)
  const apptAvailability = useMemo(() => {
    if (!apptForm.staffId || !apptForm.date || !apptForm.startTime || !apptEndTime) return null;
    return checkSlot(
      {
        staffId: Number(apptForm.staffId),
        date: apptForm.date,
        startTime: apptForm.startTime,
        endTime: apptEndTime,
      },
      appointments,
      profile?.openingHours as Record<string, string | null | undefined> | undefined,
    );
  }, [apptForm.staffId, apptForm.date, apptForm.startTime, apptEndTime, checkSlot, appointments, profile]);

  const filteredAppts = useMemo(
    () => staffFilter === "all" ? appointments : appointments.filter(a => a.staffId === staffFilter),
    [appointments, staffFilter],
  );

  // ── Effects ────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // ── Navigation ─────────────────────────────────────────────────────────
  const navigate = (dir: 1 | -1) => {
    if (view === "day") setCurrentDate(d => addDays(d, dir));
    else if (view === "week") setCurrentDate(d => addDays(d, dir * 7));
    else setCurrentDate(d => addMonths(d, dir));
  };

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseISO(`${apptForm.date}T${apptForm.startTime}`);
    const end = new Date(start.getTime() + parseInt(apptForm.duration, 10) * 60_000);
    setAppointments(prev => [...prev, {
      id: Date.now(), type: "booked", status: "upcoming",
      staffId: apptForm.staffId ? Number(apptForm.staffId) : undefined,
      start, end, title: apptForm.name, subtitle: apptForm.service, notes: apptForm.notes,
    }]);
    setApptOpen(false);
    setApptForm(defaultApptForm());
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseISO(`${blockForm.date}T${blockForm.startTime}`);
    const end = parseISO(`${blockForm.date}T${blockForm.endTime}`);
    setAppointments(prev => [...prev, {
      id: Date.now(), type: "blocked", status: "upcoming",
      staffId: blockForm.staffId ? Number(blockForm.staffId) : undefined,
      start, end, title: blockForm.reason || "Blocked",
    }]);
    setBlockOpen(false);
    setBlockForm(defaultBlockForm());
  };

  // ── Label ──────────────────────────────────────────────────────────────
  const dateLabel =
    view === "day" ? format(currentDate, "EEEE, d MMMM yyyy")
    : view === "week" ? `${format(weekDays[0], "d MMM")} – ${format(weekDays[5], "d MMM yyyy")}`
    : format(currentDate, "MMMM yyyy");

  // ── Shared render helpers ──────────────────────────────────────────────
  const renderGridLines = () => timeSlots.map((slotMin, i) => (
    <div key={i}
      className={`absolute left-0 right-0 border-t pointer-events-none ${slotMin % 60 === 0 ? "border-border/60" : "border-border/20"}`}
      style={{ top: i * SLOT_HEIGHT }}
    />
  ));

  const renderTimeLine = (forDate: Date) => {
    if (!isToday(forDate) || nowTop === null) return null;
    return (
      <div className="absolute left-0 right-0 z-10 pointer-events-none" style={{ top: nowTop }}>
        <div className="absolute -left-1 -top-1.5 w-3 h-3 rounded-full bg-red-500" />
        <div className="border-t-2 border-red-500" />
      </div>
    );
  };

  const renderTimeAxis = () => (
    <div className="w-14 shrink-0 relative border-r border-border" style={{ height: totalHeight }}>
      {timeSlots.map((slotMin, i) => (
        <div key={i} className="absolute right-2 text-[11px] text-muted-foreground select-none"
          style={{ top: i * SLOT_HEIGHT - 8 }}>
          {slotMin % 60 === 0 ? `${String(slotMin / 60).padStart(2, "0")}:00` : ""}
        </div>
      ))}
    </div>
  );

  // ── Day View ───────────────────────────────────────────────────────────
  const renderDayView = () => (
    <div className="flex-1 overflow-y-auto bg-white">
      {/* Sticky header */}
      <div className="sticky top-0 z-20 bg-white border-b shadow-sm">
        <div className={`flex items-center justify-center gap-3 py-2.5 ${isToday(currentDate) ? "bg-primary/5" : ""}`}>
          <p className={`text-xs font-semibold uppercase tracking-wider ${isToday(currentDate) ? "text-primary" : "text-muted-foreground"}`}>
            {format(currentDate, "EEEE")}
          </p>
          <p className={`text-xl font-bold ${isToday(currentDate) ? "text-primary" : "text-foreground"}`}>
            {format(currentDate, "d MMMM yyyy")}
          </p>
        </div>
        {workingStaff.length > 0 && (
          <div className="flex border-t border-border">
            <div className="w-14 shrink-0 border-r border-border" />
            {workingStaff.map(s => (
              <div key={s.id} className="flex-1 py-2 text-center border-r border-border last:border-r-0">
                <div className="flex items-center justify-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
                  <span className="font-semibold text-sm">{s.name}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{s.role}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {workingStaff.length > 0 ? (
        <div className="flex">
          {renderTimeAxis()}
          {workingStaff.map(s => {
            const colAppts = appointments.filter(
              a => a.staffId === s.id && isSameDay(a.start, currentDate) && a.status !== "cancelled",
            );
            return (
              <div key={s.id} className="flex-1 relative border-r border-border last:border-r-0"
                style={{ height: totalHeight }}>
                {renderGridLines()}
                {renderTimeLine(currentDate)}
                {colAppts.map(appt => {
                  const startMins = getHours(appt.start) * 60 + getMinutes(appt.start);
                  const top = (startMins - timeRange.open) / 30 * SLOT_HEIGHT;
                  const height = Math.max(differenceInMinutes(appt.end, appt.start), 30) / 30 * SLOT_HEIGHT;
                  if (top < 0 || top >= totalHeight) return null;
                  return (
                    <div key={appt.id}
                      className={`absolute rounded-md overflow-hidden shadow-sm ${getCardBg(appt.type, appt.status)}`}
                      style={{ top: top + 2, height: height - 4, left: 4, right: 4, zIndex: 5, borderLeft: `4px solid ${s.colorHex}` }}>
                      <div className="px-2 py-1.5 h-full flex flex-col overflow-hidden">
                        <p className="font-semibold text-sm leading-tight">{appt.title}</p>
                        {appt.subtitle && height >= 70 && (
                          <p className="text-xs opacity-80 mt-0.5 truncate">{appt.subtitle}</p>
                        )}
                        {height >= 70 && (
                          <div className="mt-auto flex items-center justify-between">
                            <p className="text-xs opacity-60">
                              {format(appt.start, "HH:mm")}–{format(appt.end, "HH:mm")}
                            </p>
                            {appt.price !== undefined && appt.type === "booked" && (
                              <p className="text-xs font-bold">£{appt.price}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center justify-center text-muted-foreground text-sm py-20">
          No staff scheduled for {format(currentDate, "EEEE")}s. Navigate to a working day or add staff.
        </div>
      )}
    </div>
  );

  // ── Week View ──────────────────────────────────────────────────────────
  const renderWeekView = () => (
    <div className="flex-1 overflow-auto bg-white">
      <div className="sticky top-0 z-20 bg-white border-b shadow-sm flex">
        <div className="w-14 shrink-0 border-r border-border" />
        {weekDays.map((day, i) => (
          <div key={i}
            className={`flex-1 py-2.5 text-center border-r border-border last:border-r-0 ${isToday(day) ? "bg-primary/5" : ""}`}>
            <p className={`text-xs font-semibold uppercase tracking-wide ${isToday(day) ? "text-primary" : "text-muted-foreground"}`}>
              {format(day, "EEE")}
            </p>
            <p className={`text-xl font-bold mt-0.5 leading-tight ${isToday(day) ? "text-primary" : "text-foreground"}`}>
              {format(day, "d")}
            </p>
          </div>
        ))}
      </div>

      <div className="flex">
        {renderTimeAxis()}
        {weekDays.map((day, di) => {
          const dayAppts = filteredAppts.filter(
            a => isSameDay(a.start, day) && a.status !== "cancelled",
          );
          return (
            <div key={di} className="flex-1 relative border-r border-border last:border-r-0"
              style={{ height: totalHeight }}>
              {renderGridLines()}
              {renderTimeLine(day)}
              {dayAppts.map(appt => {
                const startMins = getHours(appt.start) * 60 + getMinutes(appt.start);
                const top = (startMins - timeRange.open) / 30 * SLOT_HEIGHT;
                const height = Math.max(differenceInMinutes(appt.end, appt.start), 30) / 30 * SLOT_HEIGHT;
                if (top < 0 || top >= totalHeight) return null;
                const staffMember = getStaffById(appt.staffId);
                const borderColor = staffMember?.colorHex ?? "#9CA3AF";
                return (
                  <div key={appt.id}
                    className={`absolute rounded-md overflow-hidden shadow-sm ${getCardBg(appt.type, appt.status)}`}
                    style={{ top: top + 2, height: height - 4, left: 3, right: 3, zIndex: 5, borderLeft: `3px solid ${borderColor}` }}>
                    <div className="px-2 py-1 h-full flex flex-col overflow-hidden">
                      <p className="font-semibold text-[11px] leading-tight truncate">{appt.title}</p>
                      {appt.subtitle && height >= 84 && (
                        <p className="text-[10px] opacity-75 truncate">{appt.subtitle}</p>
                      )}
                      {height >= 112 && (
                        <div className="mt-auto flex items-center justify-between">
                          <p className="text-[10px] opacity-55">{format(appt.start, "HH:mm")}</p>
                          {appt.price !== undefined && appt.type === "booked" && (
                            <p className="text-[10px] font-bold">£{appt.price}</p>
                          )}
                        </div>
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
  );

  // ── Month View ─────────────────────────────────────────────────────────
  const renderMonthView = () => (
    <div className="flex-1 overflow-y-auto bg-white p-4">
      <div className="grid grid-cols-7 mb-1">
        {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => (
          <div key={d} className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {monthGrid.map((day, i) => {
          const dayAppts = appointments.filter(
            a => isSameDay(a.start, day) && a.status !== "cancelled",
          );
          const inMonth = isSameMonth(day, currentDate);
          return (
            <div key={i}
              onClick={() => { setCurrentDate(day); setView("day"); }}
              className={`bg-white min-h-[90px] p-2 cursor-pointer hover:bg-muted/30 transition-colors ${!inMonth ? "opacity-35" : ""}`}>
              <div className={`text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full mb-1 ${
                isToday(day) ? "bg-primary text-white" : "text-foreground"
              }`}>
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayAppts.slice(0, 3).map(appt => {
                  const staffMember = getStaffById(appt.staffId);
                  return (
                    <div key={appt.id}
                      className="text-[10px] truncate leading-tight pl-1.5 py-0.5 rounded-sm"
                      style={{ borderLeft: `3px solid ${staffMember?.colorHex ?? "#9CA3AF"}`, backgroundColor: `${staffMember?.colorHex ?? "#9CA3AF"}15` }}>
                      <span className="opacity-90">{format(appt.start, "HH:mm")} {appt.title}</span>
                    </div>
                  );
                })}
                {dayAppts.length > 3 && (
                  <p className="text-[10px] text-muted-foreground pl-1">+{dayAppts.length - 3} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── Main render ────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* Toolbar */}
      <div className="flex-none px-4 py-3 bg-card border-b flex items-center justify-between gap-3 flex-wrap">
        {/* Navigation */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => navigate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>
            Today
          </Button>
          <span className="font-semibold text-base ml-1 text-foreground">{dateLabel}</span>
        </div>

        {/* View switcher + week staff filter */}
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border overflow-hidden">
            {(["day", "week", "month"] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                  view === v ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted/50"
                }`}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          {view === "week" && (
            <Select
              value={String(staffFilter)}
              onValueChange={v => setStaffFilter(v === "all" ? "all" : Number(v))}
            >
              <SelectTrigger className="h-9 w-[150px] text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Staff</SelectItem>
                {activeStaff.map(s => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
                      {s.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => { setBlockForm(defaultBlockForm()); setBlockOpen(true); }}>
            <Ban className="h-4 w-4 mr-2" /> Block Time
          </Button>
          <Button onClick={() => { setApptForm(defaultApptForm()); setApptOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" /> New Appointment
          </Button>
        </div>
      </div>

      {/* Calendar content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {view === "day"   && renderDayView()}
        {view === "week"  && renderWeekView()}
        {view === "month" && renderMonthView()}
      </div>

      {/* New Appointment Modal */}
      <Dialog open={apptOpen} onOpenChange={setApptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>New Appointment</DialogTitle></DialogHeader>
          <form onSubmit={handleSaveAppointment} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Staff Member</Label>
              <Select value={apptForm.staffId} onValueChange={v => setApptForm(f => ({ ...f, staffId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
                <SelectContent>
                  {activeStaff.map(s => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
                        {s.name} — {s.role}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Customer Name</Label>
              <Input required placeholder="e.g. Jane Smith"
                value={apptForm.name} onChange={e => setApptForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Service</Label>
              <Input placeholder="e.g. Cut & Blow Dry"
                value={apptForm.service} onChange={e => setApptForm(f => ({ ...f, service: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" required value={apptForm.date}
                  onChange={e => setApptForm(f => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input type="time" required step={1800} value={apptForm.startTime}
                  onChange={e => setApptForm(f => ({ ...f, startTime: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Duration</Label>
              <Select value={apptForm.duration} onValueChange={v => setApptForm(f => ({ ...f, duration: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[30,45,60,90,120,150,180].map(d => (
                    <SelectItem key={d} value={String(d)}>{d} minutes</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input placeholder="Any notes..." value={apptForm.notes}
                onChange={e => setApptForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            {/* ── Availability result panel ──────────────────────────────── */}
            {apptAvailability && (
              <div className={`rounded-lg border px-3.5 py-3 text-sm flex items-start gap-2.5 ${
                apptAvailability.available
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : apptAvailability.requiresConfirmation
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-red-50 border-red-200 text-red-700"
              }`}>
                <span className="text-base leading-none mt-0.5 shrink-0 font-semibold">
                  {apptAvailability.available ? "✓" : apptAvailability.requiresConfirmation ? "⚠" : "✗"}
                </span>
                <div className="space-y-0.5 flex-1 min-w-0">
                  {apptAvailability.available && (
                    <p className="font-semibold">Slot available</p>
                  )}
                  {apptAvailability.requiresConfirmation && (
                    <>
                      <p className="font-semibold">Confirmation required</p>
                      <p className="text-xs opacity-80 leading-relaxed">
                        {apptAvailability.confirmationMessage}
                      </p>
                    </>
                  )}
                  {!apptAvailability.available && !apptAvailability.requiresConfirmation && (
                    <>
                      <p className="font-semibold">
                        Unavailable
                        {apptAvailability.priority && (
                          <span className="font-normal opacity-70 ml-1">
                            · Priority {apptAvailability.priority} — {apptAvailability.blockingLabel}
                          </span>
                        )}
                      </p>
                      {apptAvailability.blockingDetail && (
                        <p className="text-xs opacity-80">{apptAvailability.blockingDetail}</p>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setApptOpen(false)}>Cancel</Button>
              {apptAvailability?.requiresConfirmation ? (
                <Button
                  type="submit"
                  variant="outline"
                  className="border-amber-400 text-amber-700 hover:bg-amber-50 hover:border-amber-500"
                >
                  Send for Confirmation
                </Button>
              ) : (
                <Button type="submit">Save Appointment</Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Block Time Modal */}
      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Block Time</DialogTitle></DialogHeader>
          <form onSubmit={handleSaveBlock} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Staff Member</Label>
              <Select value={blockForm.staffId} onValueChange={v => setBlockForm(f => ({ ...f, staffId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
                <SelectContent>
                  {activeStaff.map(s => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
                        {s.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input placeholder="e.g. Staff training" value={blockForm.reason}
                onChange={e => setBlockForm(f => ({ ...f, reason: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" required value={blockForm.date}
                onChange={e => setBlockForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input type="time" required step={1800} value={blockForm.startTime}
                  onChange={e => setBlockForm(f => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>End Time</Label>
                <Input type="time" required step={1800} value={blockForm.endTime}
                  onChange={e => setBlockForm(f => ({ ...f, endTime: e.target.value }))} />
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
