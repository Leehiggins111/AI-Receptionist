export type WorkingDay =
  | "monday" | "tuesday" | "wednesday" | "thursday"
  | "friday" | "saturday" | "sunday";

export const ALL_DAYS: { key: WorkingDay; label: string; short: string }[] = [
  { key: "monday",    label: "Monday",    short: "Mon" },
  { key: "tuesday",   label: "Tuesday",   short: "Tue" },
  { key: "wednesday", label: "Wednesday", short: "Wed" },
  { key: "thursday",  label: "Thursday",  short: "Thu" },
  { key: "friday",    label: "Friday",    short: "Fri" },
  { key: "saturday",  label: "Saturday",  short: "Sat" },
  { key: "sunday",    label: "Sunday",    short: "Sun" },
];

export const STAFF_COLORS: { name: string; hex: string }[] = [
  { name: "Blue",   hex: "#3B82F6" },
  { name: "Purple", hex: "#8B5CF6" },
  { name: "Pink",   hex: "#EC4899" },
  { name: "Green",  hex: "#10B981" },
  { name: "Orange", hex: "#F97316" },
  { name: "Red",    hex: "#EF4444" },
  { name: "Teal",   hex: "#14B8A6" },
  { name: "Indigo", hex: "#6366F1" },
];

export interface DayAvailability {
  enabled: boolean;
  start: string;
  end: string;
  lunchStart: string;
  lunchEnd: string;
}

export type WeeklyAvailability = Record<WorkingDay, DayAvailability>;

export interface StaffMember {
  id: number;
  name: string;
  role: string;
  phone: string;
  email: string;
  workingDays: WorkingDay[];
  workingHoursStart: string;
  workingHoursEnd: string;
  services: string[];
  colorHex: string;
  active: boolean;
  availability: WeeklyAvailability;
  notes: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function on(
  start = "09:00",
  end = "18:00",
  lunchStart = "13:00",
  lunchEnd = "14:00",
): DayAvailability {
  return { enabled: true, start, end, lunchStart, lunchEnd };
}

function off(): DayAvailability {
  return { enabled: false, start: "09:00", end: "18:00", lunchStart: "13:00", lunchEnd: "14:00" };
}

export const DEFAULT_AVAILABILITY: WeeklyAvailability = {
  monday: on(),
  tuesday: on(),
  wednesday: on(),
  thursday: on(),
  friday: on(),
  saturday: off(),
  sunday: off(),
};

export const DEMO_STAFF: StaffMember[] = [
  {
    id: 1,
    name: "Sarah",
    role: "Senior Stylist",
    phone: "07700 900001",
    email: "sarah@salon.com",
    workingDays: ["tuesday","wednesday","thursday","friday","saturday"],
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    services: ["Cut & Blow Dry", "Dry Cut", "Kids Cut", "Balayage"],
    colorHex: "#3B82F6",
    active: true,
    notes: "",
    availability: {
      monday:    off(),
      tuesday:   on("09:00", "18:00", "13:00", "14:00"),
      wednesday: on("09:00", "18:00", "13:00", "14:00"),
      thursday:  on("09:00", "18:00", "13:00", "14:00"),
      friday:    on("09:00", "18:00", "13:00", "14:00"),
      saturday:  on("09:00", "18:00", "13:00", "14:00"),
      sunday:    off(),
    },
  },
  {
    id: 2,
    name: "Samantha",
    role: "Colour Specialist",
    phone: "07700 900002",
    email: "samantha@salon.com",
    workingDays: ["wednesday","thursday","friday","saturday"],
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    services: ["Full Colour", "Highlights", "Balayage", "Colour Correction"],
    colorHex: "#8B5CF6",
    active: true,
    notes: "Prefers not to take walk-ins for colour services.",
    availability: {
      monday:    off(),
      tuesday:   off(),
      wednesday: on("09:00", "18:00", "12:30", "13:30"),
      thursday:  on("09:00", "18:00", "12:30", "13:30"),
      friday:    on("09:00", "18:00", "12:30", "13:30"),
      saturday:  on("09:00", "18:00", "12:30", "13:30"),
      sunday:    off(),
    },
  },
  {
    id: 3,
    name: "Chloe",
    role: "Junior Stylist",
    phone: "07700 900003",
    email: "chloe@salon.com",
    workingDays: ["tuesday","thursday","friday"],
    workingHoursStart: "09:00",
    workingHoursEnd: "17:00",
    services: ["Kids Cut", "Dry Cut", "Blow Dry"],
    colorHex: "#EC4899",
    active: true,
    notes: "",
    availability: {
      monday:    off(),
      tuesday:   on("09:00", "17:00", "12:00", "13:00"),
      wednesday: off(),
      thursday:  on("09:00", "17:00", "12:00", "13:00"),
      friday:    on("09:00", "17:00", "12:00", "13:00"),
      saturday:  off(),
      sunday:    off(),
    },
  },
];
