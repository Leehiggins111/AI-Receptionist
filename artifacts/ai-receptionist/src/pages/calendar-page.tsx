import { useState, useMemo, useEffect } from "react";
import {
  format,
  addDays,
  startOfWeek,
  isSameDay,
  isToday,
  addWeeks,
  subWeeks,
  getHours,
  getMinutes,
  set,
  differenceInMinutes,
  parseISO
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus, Ban, CalendarIcon, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type ViewType = "week" | "day";

type AppointmentType = "booked" | "lunch" | "blocked";

interface Appointment {
  id: number | string;
  type: AppointmentType;
  start: Date;
  end: Date;
  title: string;
  subtitle: string;
}

const TODAY = new Date();

function thisWeekDay(dayOffset: number, hour: number, minute = 0) {
  const d = new Date(TODAY);
  const currentDay = d.getDay(); // 0=Sun, 1=Mon...
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((currentDay + 6) % 7)); // normalize to Monday
  monday.setHours(hour, minute, 0, 0);
  const target = new Date(monday);
  target.setDate(monday.getDate() + dayOffset);
  return target;
}

const INITIAL_APPOINTMENTS: Appointment[] = [
  // Monday
  { id: 1, type: "booked",  start: thisWeekDay(0, 9, 0),  end: thisWeekDay(0, 10, 0), title: "Sarah M.", subtitle: "Cut & Blow Dry" },
  { id: 2, type: "booked",  start: thisWeekDay(0, 11, 0), end: thisWeekDay(0, 12, 0), title: "James T.", subtitle: "Dry Cut" },
  { id: 3, type: "lunch",   start: thisWeekDay(0, 13, 0), end: thisWeekDay(0, 14, 0), title: "Lunch Break", subtitle: "" },
  { id: 4, type: "booked",  start: thisWeekDay(0, 14, 0), end: thisWeekDay(0, 17, 0), title: "Emma L.", subtitle: "Balayage" },

  // Tuesday
  { id: 5, type: "booked",  start: thisWeekDay(1, 10, 0), end: thisWeekDay(1, 11, 30), title: "Priya K.", subtitle: "Full Colour" },
  { id: 6, type: "lunch",   start: thisWeekDay(1, 13, 0), end: thisWeekDay(1, 14, 0), title: "Lunch Break", subtitle: "" },
  { id: 7, type: "blocked", start: thisWeekDay(1, 16, 0), end: thisWeekDay(1, 18, 0), title: "Blocked", subtitle: "" },

  // Wednesday
  { id: 8, type: "booked",  start: thisWeekDay(2, 9, 30), end: thisWeekDay(2, 10, 0), title: "Lily H.", subtitle: "Kids Cut" },
  { id: 9, type: "lunch",   start: thisWeekDay(2, 13, 0), end: thisWeekDay(2, 14, 0), title: "Lunch Break", subtitle: "" },

  // Thursday
  { id: 10, type: "booked", start: thisWeekDay(3, 9, 0),  end: thisWeekDay(3, 11, 0), title: "Chloe R.", subtitle: "Highlights" },
  { id: 11, type: "lunch",  start: thisWeekDay(3, 13, 0), end: thisWeekDay(3, 14, 0), title: "Lunch Break", subtitle: "" },
  { id: 12, type: "booked", start: thisWeekDay(3, 15, 0), end: thisWeekDay(3, 15, 30), title: "Tom B.", subtitle: "Dry Cut" },

  // Friday
  { id: 13, type: "booked", start: thisWeekDay(4, 10, 0), end: thisWeekDay(4, 11, 0), title: "Nina W.", subtitle: "Cut & Blow Dry" },
  { id: 14, type: "lunch",  start: thisWeekDay(4, 13, 0), end: thisWeekDay(4, 14, 0), title: "Lunch Break", subtitle: "" },

  // Saturday (lighter day)
  { id: 15, type: "booked", start: thisWeekDay(5, 10, 0), end: thisWeekDay(5, 10, 30), title: "Grace A.", subtitle: "Kids Cut" },
  { id: 16, type: "booked", start: thisWeekDay(5, 11, 0), end: thisWeekDay(5, 12, 0), title: "Ava D.", subtitle: "Dry Cut" },
  { id: 17, type: "lunch",  start: thisWeekDay(5, 13, 0), end: thisWeekDay(5, 14, 0), title: "Lunch Break", subtitle: "" },

  // Sunday (closed)
  { id: 18, type: "blocked", start: thisWeekDay(6, 9, 0), end: thisWeekDay(6, 18, 0), title: "Closed", subtitle: "" },
];

const START_HOUR = 9;
const END_HOUR = 18;
const SLOT_HEIGHT = 48; // 30 minutes
const HOUR_HEIGHT = SLOT_HEIGHT * 2; // 96px

const TIME_SLOTS = Array.from({ length: (END_HOUR - START_HOUR) * 2 }).map((_, i) => {
  const hour = START_HOUR + Math.floor(i / 2);
  const minute = (i % 2) === 0 ? "00" : "30";
  return `${hour}:${minute}`;
});

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<ViewType>("week");
  const [appointments, setAppointments] = useState<Appointment[]>(INITIAL_APPOINTMENTS);
  const [now, setNow] = useState(new Date());

  // Modals state
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);

  // Form state
  const [formDate, setFormDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [formStart, setFormStart] = useState("09:00");
  const [formEnd, setFormEnd] = useState("09:30");
  const [formTitle, setFormTitle] = useState("");
  const [formSubtitle, setFormSubtitle] = useState("");
  const [formType, setFormType] = useState<AppointmentType>("booked");

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const currentMonday = startOfWeek(currentDate, { weekStartsOn: 1 });

  const days = useMemo(() => {
    if (view === "day") return [currentDate];
    return Array.from({ length: 7 }).map((_, i) => addDays(currentMonday, i));
  }, [view, currentDate, currentMonday]);

  const handlePrev = () => {
    if (view === "week") setCurrentDate(subWeeks(currentDate, 1));
    else setCurrentDate(addDays(currentDate, -1));
  };

  const handleNext = () => {
    if (view === "week") setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const resetForm = () => {
    setFormDate(format(currentDate, "yyyy-MM-dd"));
    setFormStart("09:00");
    setFormEnd("09:30");
    setFormTitle("");
    setFormSubtitle("");
    setFormType("booked");
  };

  const openAppointmentModal = () => {
    resetForm();
    setFormType("booked");
    setIsAppointmentModalOpen(true);
  };

  const openBlockModal = () => {
    resetForm();
    setFormType("blocked");
    setIsBlockModalOpen(true);
  };

  const handleAddAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const startDate = parseISO(`${formDate}T${formStart}`);
    const endDate = parseISO(`${formDate}T${formEnd}`);

    const newAppt: Appointment = {
      id: Date.now().toString(),
      type: formType,
      start: startDate,
      end: endDate,
      title: formTitle || (formType === "blocked" ? "Blocked" : formType === "lunch" ? "Lunch Break" : "New Appointment"),
      subtitle: formSubtitle,
    };

    setAppointments([...appointments, newAppt]);
    setIsAppointmentModalOpen(false);
    setIsBlockModalOpen(false);
  };

  const dateRangeLabel = view === "week"
    ? `${format(days[0], "EEE d")} – ${format(days[6], "EEE d MMMM yyyy")}`
    : format(currentDate, "EEEE, d MMMM yyyy");

  const getEventStyle = (type: AppointmentType) => {
    switch (type) {
      case "booked": return "bg-blue-100 border-blue-300 text-blue-900 border-l-4";
      case "lunch": return "bg-amber-50 border-amber-200 text-amber-700 border-l-4";
      case "blocked": return "bg-slate-100 border-slate-300 text-slate-500 border-l-4";
      default: return "";
    }
  };

  const renderCurrentTimeLine = () => {
    const currentHour = getHours(now);
    const currentMinute = getMinutes(now);

    if (currentHour < START_HOUR || currentHour >= END_HOUR) return null;

    const top = ((currentHour * 60 + currentMinute) - (START_HOUR * 60)) / 30 * SLOT_HEIGHT;

    return (
      <div
        className="absolute left-0 right-0 border-t-2 border-red-500 z-10 pointer-events-none"
        style={{ top: `${top}px` }}
      >
        <div className="absolute -left-2 -top-1.5 h-3 w-3 rounded-full bg-red-500" />
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-background p-4 md:p-6 pb-0">
      <div className="flex-none bg-card rounded-t-xl border border-b-0 shadow-sm p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrev}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleNext}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={handleToday}>
            Today
          </Button>
          <h2 className="text-lg font-semibold ml-2 min-w-[240px]">
            {dateRangeLabel}
          </h2>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Button variant="outline" onClick={openBlockModal}>
            <Ban className="mr-2 h-4 w-4" />
            Block Time
          </Button>
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={openAppointmentModal}>
            <Plus className="mr-2 h-4 w-4" />
            New Appointment
          </Button>
          <Select value={view} onValueChange={(v) => setView(v as ViewType)}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="View" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Week View</SelectItem>
              <SelectItem value="day">Day View</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex-none bg-card border-x border-b border-t-0 px-4 py-3 flex items-center gap-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <div className="w-3 h-3 rounded-full bg-blue-500" />
          <span>Booked</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
          <div className="w-3 h-3 rounded-full bg-emerald-400" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-amber-700">
          <div className="w-3 h-3 rounded-full bg-amber-400" />
          <span>Lunch Break</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <div className="w-3 h-3 rounded-full bg-slate-400" />
          <span>Blocked</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-card border border-t-0 rounded-b-xl shadow-sm relative">
        <div className="min-w-[800px] h-full flex flex-col relative">
          <div className="sticky top-0 z-20 flex bg-card border-b bg-opacity-95 backdrop-blur">
            <div className="w-20 flex-none border-r" />
            <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((day, i) => (
                <div key={i} className={`py-3 text-center border-r last:border-r-0 ${isToday(day) ? 'text-primary font-bold bg-primary/5' : 'text-muted-foreground'}`}>
                  <div className="text-xs uppercase tracking-wider">{format(day, "EEE")}</div>
                  <div className="text-xl mt-0.5">{format(day, "d")}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-1 relative bg-white pb-6">
            {/* Time axis */}
            <div className="w-20 flex-none border-r relative select-none" style={{ minHeight: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}>
              {TIME_SLOTS.map((time, i) => (
                <div
                  key={i}
                  className="absolute w-full pr-2 text-xs text-muted-foreground text-right"
                  style={{ top: `${i * SLOT_HEIGHT - 8}px` }}
                >
                  {i % 2 === 0 ? time : ""}
                </div>
              ))}
            </div>

            {/* Day columns — one per day, each is a self-contained relative container */}
            <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((day, dayIndex) => {
                const dayAppts = appointments.filter(a => isSameDay(a.start, day));
                const showTimeLine = isToday(day);
                const gridStartMins = START_HOUR * 60;
                const totalHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;

                return (
                  <div
                    key={dayIndex}
                    className="relative border-r border-gray-100 last:border-r-0"
                    style={{ minHeight: `${totalHeight}px` }}
                  >
                    {/* Horizontal slot lines */}
                    {TIME_SLOTS.map((_, i) => (
                      <div
                        key={i}
                        className={`absolute left-0 right-0 ${i % 2 === 0 ? 'border-t border-gray-200' : 'border-t border-gray-100'}`}
                        style={{ top: `${i * SLOT_HEIGHT}px` }}
                      />
                    ))}

                    {/* Available background */}
                    <div className="absolute inset-0 bg-emerald-50/20 pointer-events-none" />

                    {/* Current time indicator */}
                    {showTimeLine && (() => {
                      const h = getHours(now), m = getMinutes(now);
                      if (h < START_HOUR || h >= END_HOUR) return null;
                      const top = ((h * 60 + m) - gridStartMins) / 30 * SLOT_HEIGHT;
                      return (
                        <div
                          className="absolute left-0 right-0 z-20 pointer-events-none"
                          style={{ top: `${top}px` }}
                        >
                          <div className="absolute -left-1 -top-1.5 h-3 w-3 rounded-full bg-red-500" />
                          <div className="border-t-2 border-red-500 w-full" />
                        </div>
                      );
                    })()}

                    {/* Appointments for this day */}
                    {dayAppts.map(appt => {
                      const startMins = getHours(appt.start) * 60 + getMinutes(appt.start);
                      if (startMins < gridStartMins) return null;
                      const durationMins = Math.max(differenceInMinutes(appt.end, appt.start), 30);
                      const top = ((startMins - gridStartMins) / 30) * SLOT_HEIGHT;
                      const height = (durationMins / 30) * SLOT_HEIGHT;

                      return (
                        <div
                          key={appt.id}
                          className={`absolute rounded-md p-2 overflow-hidden shadow-sm cursor-pointer hover:brightness-95 transition-all border ${getEventStyle(appt.type)}`}
                          style={{
                            top: `${top + 1}px`,
                            height: `${height - 2}px`,
                            left: '3px',
                            right: '3px',
                            zIndex: 10,
                          }}
                        >
                          <div className="font-semibold text-xs leading-tight truncate">{appt.title}</div>
                          {appt.subtitle && (
                            <div className="text-xs opacity-80 truncate mt-0.5">{appt.subtitle}</div>
                          )}
                          {height >= 48 && (
                            <div className="text-xs opacity-60 mt-1">
                              {format(appt.start, "HH:mm")} – {format(appt.end, "HH:mm")}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isAppointmentModalOpen} onOpenChange={setIsAppointmentModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>New Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddAppointment} className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label htmlFor="clientName">Client Name</Label>
              <Input id="clientName" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="e.g. Jane Doe" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="serviceName">Service</Label>
              <Input id="serviceName" value={formSubtitle} onChange={(e) => setFormSubtitle(e.target.value)} placeholder="e.g. Haircut" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="date">Date</Label>
                <Input id="date" type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="type">Type</Label>
                <Select value={formType} onValueChange={(v) => setFormType(v as AppointmentType)}>
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="booked">Booked</SelectItem>
                    <SelectItem value="lunch">Lunch Break</SelectItem>
                    <SelectItem value="blocked">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="startTime">Start Time</Label>
                <Input id="startTime" type="time" step="1800" value={formStart} onChange={(e) => setFormStart(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="endTime">End Time</Label>
                <Input id="endTime" type="time" step="1800" value={formEnd} onChange={(e) => setFormEnd(e.target.value)} required />
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsAppointmentModalOpen(false)}>Cancel</Button>
              <Button type="submit">Add Appointment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isBlockModalOpen} onOpenChange={setIsBlockModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Block Time</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddAppointment} className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label htmlFor="blockDate">Date</Label>
              <Input id="blockDate" type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="blockStartTime">Start Time</Label>
                <Input id="blockStartTime" type="time" step="1800" value={formStart} onChange={(e) => setFormStart(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="blockEndTime">End Time</Label>
                <Input id="blockEndTime" type="time" step="1800" value={formEnd} onChange={(e) => setFormEnd(e.target.value)} required />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="blockNote">Note (optional)</Label>
              <Input id="blockNote" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="e.g. Doctor's appointment" />
            </div>
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsBlockModalOpen(false)}>Cancel</Button>
              <Button type="submit">Block Time</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
