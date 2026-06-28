import { useState, useEffect, useRef, useMemo } from "react";
import { PageContainer } from "@/components/layout/page-container";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Building2,
  Clock,
  CalendarClock,
  Bot,
  FileText,
  MessageSquare,
  Bell,
  ImagePlus,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  BookOpen,
  Palette,
  Send,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type DayKey =
  | "monday" | "tuesday" | "wednesday" | "thursday"
  | "friday" | "saturday" | "sunday";

type Tone = "friendly" | "professional" | "luxury" | "relaxed";
type AutoSaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

interface DayHours {
  open: boolean;
  from: string;
  to: string;
}

interface ProfileData {
  // 1 · Business Details
  businessName: string;
  businessType: string;
  ownerName: string;
  phone: string;
  email: string;
  website: string;
  address: string;

  // 2 · Branding
  logoDataUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tagline: string;

  // 3 · Opening Hours
  hours: Record<DayKey, DayHours>;

  // 4 · Booking Rules
  bookingInterval: string;
  minNotice: string;
  maxAdvance: string;
  allowSameDay: boolean;
  cancellationNotice: string;
  bufferTime: string;
  requireDeposit: boolean;

  // 5 · AI Instructions
  greeting: string;
  tone: Tone;
  customInstructions: string;
  alwaysSay: string;
  neverSay: string;

  // 6 · Policies
  cancellationPolicy: string;
  lateArrivalPolicy: string;
  noShowPolicy: string;
  depositRefundPolicy: string;

  // 7 · Contact Channels
  channels: {
    whatsapp: boolean;
    messenger: boolean;
    sms: boolean;
    instagram: boolean;
    websiteChat: boolean;
  };

  // 8 · Notifications
  notifyNewBookings: boolean;
  notifyCancellations: boolean;
  notifyAiApprovals: boolean;
  dailySummary: boolean;
  weeklyReport: boolean;
}

// ─── Constants & Defaults ─────────────────────────────────────────────────────

const DAYS: DayKey[] = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

const DEFAULT_HOURS: Record<DayKey, DayHours> = {
  monday:    { open: true,  from: "09:00", to: "17:00" },
  tuesday:   { open: true,  from: "09:00", to: "17:00" },
  wednesday: { open: true,  from: "09:00", to: "17:00" },
  thursday:  { open: true,  from: "09:00", to: "17:00" },
  friday:    { open: true,  from: "09:00", to: "17:00" },
  saturday:  { open: true,  from: "09:00", to: "13:00" },
  sunday:    { open: false, from: "",      to: ""       },
};

const DEFAULT_DATA: ProfileData = {
  businessName: "", businessType: "", ownerName: "",
  phone: "", email: "", website: "", address: "",
  logoDataUrl: "", primaryColor: "", secondaryColor: "", accentColor: "", tagline: "",
  hours: DEFAULT_HOURS,
  bookingInterval: "30", minNotice: "60", maxAdvance: "30",
  allowSameDay: true, cancellationNotice: "24", bufferTime: "0", requireDeposit: false,
  greeting: "", tone: "friendly", customInstructions: "", alwaysSay: "", neverSay: "",
  cancellationPolicy: "", lateArrivalPolicy: "", noShowPolicy: "", depositRefundPolicy: "",
  channels: { whatsapp: false, messenger: false, sms: false, instagram: false, websiteChat: false },
  notifyNewBookings: true, notifyCancellations: true, notifyAiApprovals: true,
  dailySummary: false, weeklyReport: false,
};

const STORAGE_KEY = "ai-receptionist-business-profile";

const CHANNEL_LABELS: Record<keyof ProfileData["channels"], string> = {
  whatsapp: "WhatsApp", messenger: "Facebook Messenger",
  sms: "SMS", instagram: "Instagram DMs", websiteChat: "Website Chat",
};

// ─── Utility functions ────────────────────────────────────────────────────────

/** Convert a #rrggbb hex colour to the HSL string format used by this project's CSS variables. */
function hexToHslString(hex: string): string | null {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Compress a raster image to max 480px and JPEG 82% to keep localStorage usage low. SVG is left untouched. */
async function compressImageDataUrl(dataUrl: string, mimeType: string): Promise<string> {
  if (mimeType === "image/svg+xml") return dataUrl;
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const MAX = 480;
      const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(dataUrl); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** Format an H:MM 24-hour string as a readable 12-hour time. */
function fmtTime(t: string): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "pm" : "am";
  const hour = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return m === 0 ? `${hour}${ampm}` : `${hour}:${m.toString().padStart(2, "0")}${ampm}`;
}

/** Compute per-section completion from the current profile data. */
function getCompletionStatus(data: ProfileData) {
  const sections = [
    {
      name: "Business Details",
      complete: !!(data.businessName.trim() && data.phone.trim() && data.email.trim()),
      missing: [
        !data.businessName.trim() && "Business name",
        !data.phone.trim()        && "Phone number",
        !data.email.trim()        && "Email address",
      ].filter(Boolean) as string[],
    },
    {
      name: "Opening Hours",
      complete: DAYS.some((d) => data.hours[d].open),
      missing: DAYS.some((d) => data.hours[d].open) ? [] : ["At least one open day required"],
    },
    {
      name: "Booking Rules",
      complete: true,
      missing: [],
    },
    {
      name: "AI Instructions",
      complete: !!(data.greeting.trim() || data.customInstructions.trim()),
      missing: (!data.greeting.trim() && !data.customInstructions.trim())
        ? ["Greeting or custom instructions"]
        : [],
    },
    {
      name: "Policies",
      complete: !!(
        data.cancellationPolicy.trim() || data.lateArrivalPolicy.trim() ||
        data.noShowPolicy.trim()       || data.depositRefundPolicy.trim()
      ),
      missing: !(
        data.cancellationPolicy.trim() || data.lateArrivalPolicy.trim() ||
        data.noShowPolicy.trim()       || data.depositRefundPolicy.trim()
      ) ? ["At least one policy"] : [],
    },
    {
      name: "Contact Channels",
      complete: Object.values(data.channels).some(Boolean),
      missing: Object.values(data.channels).some(Boolean) ? [] : ["No channels enabled"],
    },
    {
      name: "Notifications",
      complete: true,
      missing: [],
    },
    {
      name: "Branding",
      complete: !!(data.primaryColor && /^#[0-9a-f]{6}$/i.test(data.primaryColor)),
      missing: !data.primaryColor ? ["Primary brand colour"] : [],
    },
  ];
  const completedCount = sections.filter((s) => s.complete).length;
  return { sections, percentage: Math.round((completedCount / sections.length) * 100) };
}

/** Generate a simulated AI response from the configured profile data. */
function generateAiResponse(question: string, profile: ProfileData): string {
  const q = question.toLowerCase().trim();
  const fmt = (d: DayKey) => d.charAt(0).toUpperCase() + d.slice(1);

  // Specific day check
  for (const day of DAYS) {
    if (q.includes(day)) {
      const h = profile.hours[day];
      if (!h.open) {
        const next = DAYS.find((d) => profile.hours[d].open);
        return `We're closed on ${fmt(day)}s, sorry! ${next ? `Our next open day is ${fmt(next)} from ${fmtTime(profile.hours[next].from)}.` : ""} Can I book you in for another time?`;
      }
      return `Yes, we're open on ${fmt(day)}s from ${fmtTime(h.from)} to ${fmtTime(h.to)}. Would you like to book an appointment?`;
    }
  }

  // Tomorrow
  if (q.includes("tomorrow")) {
    const dayKeys: DayKey[] = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const tomorrowKey = dayKeys[new Date(Date.now() + 86_400_000).getDay()];
    const h = profile.hours[tomorrowKey];
    if (!h.open) return `Unfortunately we're closed tomorrow (${fmt(tomorrowKey)}). I'd be happy to find you another day — what works for you?`;
    const noticeLabel = parseInt(profile.minNotice) >= 60
      ? `${parseInt(profile.minNotice) / 60} hour(s)` : `${profile.minNotice} minutes`;
    return `Tomorrow looks great — we're open ${fmtTime(h.from)} to ${fmtTime(h.to)} on ${fmt(tomorrowKey)}. Note we need at least ${noticeLabel} notice. What service were you looking for?`;
  }

  // General opening hours
  if (q.includes("open") || q.includes("hours") || q.includes("when") || q.includes("close")) {
    const openDays = DAYS.filter((d) => profile.hours[d].open);
    const closedDays = DAYS.filter((d) => !profile.hours[d].open);
    if (!openDays.length) return "Our opening hours haven't been configured yet — please contact us directly for availability.";
    const list = openDays.map((d) => `${fmt(d)}: ${fmtTime(profile.hours[d].from)}–${fmtTime(profile.hours[d].to)}`).join(", ");
    return `Our opening hours are: ${list}.${closedDays.length ? ` We're closed on ${closedDays.map(fmt).join(" and ")}.` : ""}`;
  }

  // Cancellation
  if (q.includes("cancel")) {
    if (profile.cancellationPolicy.trim()) return profile.cancellationPolicy;
    return `We ask for at least ${profile.cancellationNotice} hours notice for cancellations. Please contact us as soon as possible and we'll do our best to help.`;
  }

  // Deposit / payment
  if (q.includes("deposit") || q.includes("pay") || q.includes("payment")) {
    if (profile.requireDeposit) {
      if (profile.depositRefundPolicy.trim()) return `Yes, we require a deposit to secure your booking. ${profile.depositRefundPolicy}`;
      return "Yes, a deposit is required when booking. We'll give you full details at the time of booking.";
    }
    return "No deposit needed — just your contact details to confirm the appointment!";
  }

  // Late arrival
  if (q.includes("late") || q.includes("running late")) {
    if (profile.lateArrivalPolicy.trim()) return profile.lateArrivalPolicy;
    return "If you're running late, please give us a call as soon as you can and we'll do our best to accommodate you.";
  }

  // No-show
  if (q.includes("no show") || q.includes("no-show") || q.includes("miss")) {
    if (profile.noShowPolicy.trim()) return profile.noShowPolicy;
    return "If you can't make your appointment, please let us know in advance so we can offer the slot to someone else.";
  }

  // Contact / phone
  if (q.includes("phone") || q.includes("contact") || q.includes("call") || q.includes("reach")) {
    const parts = [profile.phone && `call us on ${profile.phone}`, profile.email && `email ${profile.email}`, profile.website && `visit ${profile.website}`].filter(Boolean);
    if (!parts.length) return "Please get in touch using the contact details on our website.";
    return `You can ${parts.join(" or ")}. We're always happy to help!`;
  }

  // Address
  if (q.includes("where") || q.includes("address") || q.includes("located") || q.includes("find you")) {
    if (profile.address) return `You'll find us at ${profile.address}.${profile.website ? ` Directions are also on our website: ${profile.website}` : ""}`;
    return `Please contact us directly for our address — ${profile.phone || profile.email || "see our contact details"}.`;
  }

  // General booking
  if (q.includes("book") || q.includes("appointment") || q.includes("available")) {
    const weeks = Math.round(parseInt(profile.maxAdvance) / 7);
    return `We'd love to book you in! We're taking appointments up to ${weeks} week${weeks === 1 ? "" : "s"} in advance. What service were you interested in?`;
  }

  // Fallback / greeting
  const greet = profile.greeting?.trim() || `Hello and welcome${profile.businessName ? ` to ${profile.businessName}` : ""}!`;
  return `${greet} I'm here to help with bookings, answer questions about our services, and give you everything you need. What can I help you with today?`;
}

// ─── Shared sub-components ────────────────────────────────────────────────────

function FieldRow({ label, hint, error, children }: {
  label: string; hint?: string; error?: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

function ToggleRow({ label, description, checked, onCheckedChange }: {
  label: string; description?: string; checked: boolean; onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5 border-b last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} className="shrink-0" />
    </div>
  );
}

function StyledSelect({ value, onChange, options }: {
  value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function SectionHeader({ icon: Icon, title, description }: {
  icon: React.ElementType; title: string; description: string;
}) {
  return (
    <CardHeader className="pb-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">{title}</CardTitle>
      </div>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
  );
}

// ─── Logo Upload ──────────────────────────────────────────────────────────────

function LogoUpload({ value, onChange, error, onError }: {
  value: string; onChange: (v: string) => void; error: string; onError: (e: string) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/svg+xml"];
  const MAX_BYTES = 5 * 1024 * 1024;

  const processFile = async (file: File) => {
    onError("");
    if (!ACCEPTED_TYPES.includes(file.type)) {
      onError("Invalid file type. Please upload a PNG, JPG, JPEG or SVG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError("File is too large. Maximum size is 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const raw = e.target?.result as string;
      try {
        const compressed = await compressImageDataUrl(raw, file.type);
        onChange(compressed);
      } catch {
        onError("Failed to process image. Please try again.");
      }
    };
    reader.onerror = () => onError("Failed to read file. Please try again.");
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  if (value) {
    return (
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-xl border border-border bg-muted/30 flex items-center justify-center overflow-hidden shrink-0">
          <img src={value} alt="Business logo" className="w-full h-full object-contain" />
        </div>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Logo saved and active</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              Replace
            </Button>
            <Button
              type="button" variant="outline" size="sm"
              className="text-red-500 hover:text-red-600 hover:border-red-300"
              onClick={() => { onChange(""); onError(""); }}
            >
              Remove
            </Button>
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
        <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.svg" onChange={handleInput} className="hidden" />
      </div>
    );
  }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/40 hover:bg-muted/30"
        }`}
      >
        <ImagePlus className={`h-8 w-8 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground/50"}`} />
        <div className="text-center">
          <p className="text-sm font-medium">{isDragging ? "Drop your logo here" : "Drag & drop or click to upload"}</p>
          <p className="text-xs text-muted-foreground mt-1">PNG, JPG, JPEG or SVG — max 5MB</p>
        </div>
      </div>
      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
      <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.svg" onChange={handleInput} className="hidden" />
    </div>
  );
}

// ─── Colour Picker Field ──────────────────────────────────────────────────────

function ColorPickerField({ label, value, onChange, optional = false }: {
  label: string; value: string; onChange: (v: string) => void; optional?: boolean;
}) {
  const [hexInput, setHexInput] = useState(value || "");

  useEffect(() => { setHexInput(value || ""); }, [value]);

  const handleHex = (raw: string) => {
    setHexInput(raw);
    const hex = raw.startsWith("#") ? raw : `#${raw}`;
    if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex);
  };

  const handlePicker = (hex: string) => { onChange(hex); setHexInput(hex); };

  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">
        {label}
        {optional && <span className="text-muted-foreground font-normal"> (optional)</span>}
      </Label>
      <div className="flex items-center gap-2">
        {/* Styled colour picker */}
        <div className="relative w-9 h-9 shrink-0 rounded-md border border-input shadow-sm overflow-hidden cursor-pointer">
          <div className="absolute inset-0" style={{ backgroundColor: value || "#e5e7eb" }} />
          <input
            type="color"
            value={value || "#6366f1"}
            onChange={(e) => handlePicker(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </div>
        <Input
          value={hexInput}
          onChange={(e) => handleHex(e.target.value)}
          placeholder="#6366f1"
          maxLength={7}
          className="font-mono text-sm"
        />
        {value && /^#[0-9a-f]{6}$/i.test(value) && (
          <div
            className="w-9 h-9 shrink-0 rounded-md border border-border shadow-sm"
            style={{ backgroundColor: value }}
            title={value}
          />
        )}
      </div>
    </div>
  );
}

// ─── Autosave Indicator ───────────────────────────────────────────────────────

function AutoSaveIndicator({ status }: { status: AutoSaveStatus }) {
  if (status === "idle") return null;
  return (
    <div className="flex items-center gap-1.5 text-xs shrink-0">
      {status === "pending" && (
        <span className="text-amber-600 font-medium">Unsaved changes</span>
      )}
      {status === "saving" && (
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-step-pulse" />
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-step-pulse [animation-delay:200ms]" />
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-step-pulse [animation-delay:400ms]" />
          <span className="ml-0.5">Saving…</span>
        </span>
      )}
      {status === "saved" && (
        <span className="flex items-center gap-1 text-emerald-600 font-medium animate-slide-in-up">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Saved just now
        </span>
      )}
      {status === "error" && (
        <span className="text-red-500 font-medium">Save failed — check storage</span>
      )}
    </div>
  );
}

// ─── AI Knowledge Status ──────────────────────────────────────────────────────

function KnowledgeStatus({ data }: { data: ProfileData }) {
  const { sections, percentage } = getCompletionStatus(data);
  const allComplete = percentage === 100;

  return (
    <Card className="shadow-sm">
      <CardContent className="pt-5 pb-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold">AI Knowledge Status</span>
          <div className="flex items-center gap-2">
            <span className={`text-xl font-bold tabular-nums ${allComplete ? "text-emerald-600" : "text-amber-600"}`}>
              {percentage}%
            </span>
            <span className="text-xs text-muted-foreground">AI Readiness</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2 bg-muted rounded-full mb-4 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${allComplete ? "bg-emerald-500" : "bg-amber-500"}`}
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* Section grid */}
        <div className="grid sm:grid-cols-2 gap-1.5">
          {sections.map((s) => (
            <div key={s.name} className="flex items-start gap-2">
              {s.complete ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
              )}
              <div className="min-w-0">
                <span className="text-xs font-medium">{s.name}</span>
                {s.missing.length > 0 && (
                  <p className="text-[11px] text-amber-600 mt-0.5 leading-tight">
                    {s.missing.join(", ")} missing
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Test Your AI ─────────────────────────────────────────────────────────────

const SAMPLE_QUESTIONS = [
  "Are you open on Sunday?",
  "What is your cancellation policy?",
  "Can I book tomorrow?",
  "Do you require a deposit?",
];

function TestYourAI({ data }: { data: ProfileData }) {
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);

  const handleAsk = (q: string) => {
    if (!q.trim() || thinking) return;
    setLastQuestion(q.trim());
    setAnswer(null);
    setThinking(true);
    setQuestion("");
    setTimeout(() => {
      setAnswer(generateAiResponse(q, data));
      setThinking(false);
    }, 520);
  };

  return (
    <Card className="shadow-sm">
      <SectionHeader
        icon={Bot}
        title="Test Your AI"
        description="Ask a customer question and see how the AI will respond using your configured settings."
      />
      <CardContent className="space-y-4">
        {/* Quick question chips */}
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => handleAsk(q)}
              disabled={thinking}
              className="text-xs px-3 py-1.5 rounded-full border border-border hover:bg-accent hover:border-primary/30 transition-colors text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Chat display */}
        {(lastQuestion || thinking) && (
          <div className="space-y-3 py-1">
            {/* User bubble */}
            {lastQuestion && (
              <div className="flex justify-end">
                <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-2.5 max-w-[80%] text-sm">
                  {lastQuestion}
                </div>
              </div>
            )}
            {/* Thinking indicator */}
            {thinking && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Bot className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex gap-1 px-4 py-3 bg-muted rounded-2xl rounded-tl-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-step-pulse" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-step-pulse" style={{ animationDelay: "200ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-step-pulse" style={{ animationDelay: "400ms" }} />
                </div>
              </div>
            )}
            {/* AI response */}
            {answer && !thinking && (
              <div className="flex items-start gap-2 animate-slide-in-up">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
                <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-2.5 max-w-[82%] text-sm leading-relaxed">
                  {answer}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Custom question input */}
        <div className="flex gap-2 pt-1">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAsk(question)}
            placeholder="Type a customer question…"
            disabled={thinking}
          />
          <Button
            onClick={() => handleAsk(question)}
            disabled={!question.trim() || thinking}
            className="shrink-0 gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Responses are generated entirely from your saved Business Profile — no external AI connection required.
        </p>
      </CardContent>
    </Card>
  );
}

// ─── AI Knowledge Preview ─────────────────────────────────────────────────────

function AIKnowledgePreview({ data }: { data: ProfileData }) {
  const [open, setOpen] = useState(false);

  const summary = useMemo(() => {
    const lines: string[] = [];
    const add = (line: string) => lines.push(line);
    const section = (title: string) => { add(""); add(`── ${title} ${"─".repeat(Math.max(0, 44 - title.length))}`); };

    section("BUSINESS");
    add(`  Name:    ${data.businessName || "(not set)"}`);
    if (data.businessType) add(`  Type:    ${data.businessType}`);
    if (data.ownerName)    add(`  Owner:   ${data.ownerName}`);
    if (data.phone)        add(`  Phone:   ${data.phone}`);
    if (data.email)        add(`  Email:   ${data.email}`);
    if (data.website)      add(`  Website: ${data.website}`);
    if (data.address)      add(`  Address: ${data.address}`);
    if (data.tagline)      add(`  Tagline: "${data.tagline}"`);

    section("OPENING HOURS");
    DAYS.forEach((d) => {
      const h = data.hours[d];
      const label = (d.charAt(0).toUpperCase() + d.slice(1)).padEnd(10);
      add(`  ${label} ${h.open ? `${fmtTime(h.from)} – ${fmtTime(h.to)}` : "Closed"}`);
    });

    section("BOOKING RULES");
    add(`  Interval:          ${data.bookingInterval} mins`);
    if (data.bufferTime !== "0") add(`  Buffer:            ${data.bufferTime} mins between appointments`);
    add(`  Min notice:        ${parseInt(data.minNotice) >= 60 ? `${parseInt(data.minNotice) / 60}h` : `${data.minNotice}m`}`);
    add(`  Max advance:       ${data.maxAdvance} days`);
    add(`  Same-day bookings: ${data.allowSameDay ? "Allowed" : "Not allowed"}`);
    add(`  Cancellation notice: ${data.cancellationNotice}h`);
    add(`  Deposit required:  ${data.requireDeposit ? "Yes" : "No"}`);

    section("AI INSTRUCTIONS");
    add(`  Tone: ${data.tone.charAt(0).toUpperCase() + data.tone.slice(1)}`);
    if (data.greeting)           add(`  Greeting: "${data.greeting}"`);
    if (data.customInstructions) add(`  Custom instructions: ${data.customInstructions}`);
    if (data.alwaysSay) {
      add("  Always say:");
      data.alwaysSay.split("\n").filter(Boolean).forEach((l) => add(`    • ${l}`));
    }
    if (data.neverSay) {
      add("  Never say:");
      data.neverSay.split("\n").filter(Boolean).forEach((l) => add(`    • ${l}`));
    }

    const policies = [
      ["Cancellation",  data.cancellationPolicy],
      ["Late arrival",  data.lateArrivalPolicy],
      ["No-show",       data.noShowPolicy],
      ["Deposit/refund",data.depositRefundPolicy],
    ].filter(([, v]) => v?.trim()) as [string, string][];
    if (policies.length) {
      section("POLICIES");
      policies.forEach(([label, text]) => add(`  ${label}: ${text}`));
    }

    const activeChannels = (Object.entries(data.channels) as [keyof typeof data.channels, boolean][])
      .filter(([, v]) => v).map(([k]) => CHANNEL_LABELS[k]);
    if (activeChannels.length) {
      section("ACTIVE CHANNELS");
      add(`  ${activeChannels.join(", ")}`);
    }

    if (data.primaryColor) {
      section("BRANDING");
      add(`  Primary colour: ${data.primaryColor}`);
      if (data.secondaryColor) add(`  Secondary:      ${data.secondaryColor}`);
      if (data.accentColor)    add(`  Accent:         ${data.accentColor}`);
    }

    return lines.join("\n").trimStart();
  }, [data]);

  return (
    <Card className="shadow-sm">
      <button
        type="button"
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/30 transition-colors rounded-t-xl"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Current AI Knowledge</span>
          <Badge variant="secondary" className="text-[10px] py-0">Live preview</Badge>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <div className={`overflow-hidden transition-all duration-300 ease-in-out ${open ? "max-h-[900px] opacity-100" : "max-h-0 opacity-0"}`}>
        <div className="px-6 pb-6 border-t pt-4">
          <p className="text-xs text-muted-foreground mb-3">
            This is what your AI currently knows about your business. It updates live as you edit this page.
          </p>
          <pre className="text-[11px] font-mono leading-relaxed whitespace-pre-wrap bg-muted/50 rounded-lg p-4 border text-foreground/80 overflow-auto max-h-[600px]">
            {summary}
          </pre>
        </div>
      </div>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BusinessProfile() {
  // ── State ────────────────────────────────────────────────────────────────

  const [data, setData] = useState<ProfileData>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ProfileData>;
        return {
          ...DEFAULT_DATA,
          ...parsed,
          hours:    { ...DEFAULT_HOURS,        ...(parsed.hours    ?? {}) },
          channels: { ...DEFAULT_DATA.channels, ...(parsed.channels ?? {}) },
        };
      }
    } catch { /* Corrupted storage — use defaults */ }
    return DEFAULT_DATA;
  });

  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("idle");
  const [logoError, setLogoError] = useState("");

  const isFirstRender   = useRef(true);
  const saveTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimer1    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimer2    = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Autosave (1.5s debounce) ─────────────────────────────────────────────

  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }

    setAutoSaveStatus("pending");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(() => {
      setAutoSaveStatus("saving");
      if (statusTimer1.current) clearTimeout(statusTimer1.current);

      statusTimer1.current = setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          setAutoSaveStatus("saved");
          if (statusTimer2.current) clearTimeout(statusTimer2.current);
          statusTimer2.current = setTimeout(() => setAutoSaveStatus("idle"), 3000);
        } catch {
          setAutoSaveStatus("error");
          if (statusTimer2.current) clearTimeout(statusTimer2.current);
          statusTimer2.current = setTimeout(() => setAutoSaveStatus("idle"), 3000);
        }
      }, 380);
    }, 1500);

    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [data]);

  // Cleanup all timers on unmount
  useEffect(() => () => {
    [saveTimerRef, statusTimer1, statusTimer2].forEach((r) => { if (r.current) clearTimeout(r.current); });
  }, []);

  // ── Apply brand colour to CSS variables ──────────────────────────────────

  useEffect(() => {
    const hsl = hexToHslString(data.primaryColor);
    if (hsl) {
      // These four variables cover buttons, switches, inputs and the sidebar active item
      document.documentElement.style.setProperty("--primary",         hsl);
      document.documentElement.style.setProperty("--ring",            hsl);
      document.documentElement.style.setProperty("--sidebar-primary", hsl);
      document.documentElement.style.setProperty("--sidebar-ring",    hsl);
    }
  }, [data.primaryColor]);

  // ── State helpers ─────────────────────────────────────────────────────────

  const set = <K extends keyof ProfileData>(field: K, value: ProfileData[K]) =>
    setData((prev) => ({ ...prev, [field]: value }));

  const setHour = (day: DayKey, key: keyof DayHours, value: string | boolean) =>
    setData((prev) => ({
      ...prev,
      hours: { ...prev.hours, [day]: { ...prev.hours[day], [key]: value } },
    }));

  const setChannel = (ch: keyof ProfileData["channels"], value: boolean) =>
    setData((prev) => ({ ...prev, channels: { ...prev.channels, [ch]: value } }));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <PageContainer>
      <div className="space-y-6">

        {/* ── Page Header ─────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Business Profile</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Configure how your AI receptionist represents and runs your business.
            </p>
          </div>
          <AutoSaveIndicator status={autoSaveStatus} />
        </div>

        {/* ── AI Knowledge Banner ──────────────────────────────────────────── */}
        <div className="flex items-start gap-3 px-4 py-3.5 bg-primary/5 border border-primary/15 rounded-xl">
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
            <Bot className="h-3.5 w-3.5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">AI Knowledge Base</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Everything configured on this page is used by your AI Receptionist to answer customer questions, book appointments and represent your business.
            </p>
          </div>
        </div>

        {/* ── AI Knowledge Status ──────────────────────────────────────────── */}
        <KnowledgeStatus data={data} />

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 1 · Business Details                                               */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={Building2}
            title="Business Details"
            description="Core information about your business"
          />
          <CardContent className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <FieldRow label="Business Name *">
                <Input value={data.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="The Style Studio" />
              </FieldRow>
              <FieldRow label="Business Type">
                <Input value={data.businessType} onChange={(e) => set("businessType", e.target.value)} placeholder="Hair Salon, Spa, Clinic…" />
              </FieldRow>
              <FieldRow label="Owner Name">
                <Input value={data.ownerName} onChange={(e) => set("ownerName", e.target.value)} placeholder="Jane Doe" />
              </FieldRow>
              <FieldRow label="Phone *">
                <Input value={data.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+44 7700 900000" />
              </FieldRow>
              <FieldRow label="Email *">
                <Input type="email" value={data.email} onChange={(e) => set("email", e.target.value)} placeholder="hello@thestylestudio.co.uk" />
              </FieldRow>
              <FieldRow label="Website">
                <Input value={data.website} onChange={(e) => set("website", e.target.value)} placeholder="https://thestylestudio.co.uk" />
              </FieldRow>
            </div>
            <FieldRow label="Address">
              <Textarea value={data.address} onChange={(e) => set("address", e.target.value)} placeholder="123 High Street, London, EC1A 1BB" className="resize-none" rows={2} />
            </FieldRow>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 2 · Branding                                                       */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={Palette}
            title="Branding"
            description="Your brand colours update the entire app's primary colour theme instantly."
          />
          <CardContent className="space-y-6">
            <FieldRow label="Business Logo">
              <LogoUpload value={data.logoDataUrl} onChange={(v) => set("logoDataUrl", v)} error={logoError} onError={setLogoError} />
            </FieldRow>

            <FieldRow label="Business Tagline" hint="Shown in the AI greeting and marketing materials.">
              <Input value={data.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="Where beauty meets expertise" />
            </FieldRow>

            <div className="grid gap-5 sm:grid-cols-3">
              <ColorPickerField
                label="Primary Brand Colour"
                value={data.primaryColor}
                onChange={(v) => set("primaryColor", v)}
              />
              <ColorPickerField
                label="Secondary Colour"
                value={data.secondaryColor}
                onChange={(v) => set("secondaryColor", v)}
                optional
              />
              <ColorPickerField
                label="Accent Colour"
                value={data.accentColor}
                onChange={(v) => set("accentColor", v)}
                optional
              />
            </div>

            {data.primaryColor && /^#[0-9a-f]{6}$/i.test(data.primaryColor) && (
              <div className="flex items-center gap-3 p-3 bg-muted/40 rounded-lg border text-xs text-muted-foreground animate-fade-in-scale">
                <div className="w-4 h-4 rounded shrink-0" style={{ backgroundColor: data.primaryColor }} />
                <span>Primary colour <span className="font-mono text-foreground">{data.primaryColor}</span> is active — buttons, switches and sidebar are updated.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 3 · Opening Hours                                                  */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={Clock}
            title="Opening Hours"
            description="The AI uses these to know when bookings can be accepted."
          />
          <CardContent>
            {DAYS.map((day) => {
              const h = data.hours[day];
              return (
                <div key={day} className="flex items-center gap-3 py-3 border-b last:border-0 flex-wrap sm:flex-nowrap">
                  <span className="w-24 text-sm font-medium capitalize shrink-0">{day}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch checked={h.open} onCheckedChange={(v) => setHour(day, "open", v)} aria-label={`${day} open`} />
                    <span className="text-xs text-muted-foreground w-12">{h.open ? "Open" : "Closed"}</span>
                  </div>
                  {h.open ? (
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <input type="time" value={h.from} onChange={(e) => setHour(day, "from", e.target.value)}
                        className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                      <span className="text-xs text-muted-foreground shrink-0">to</span>
                      <input type="time" value={h.to} onChange={(e) => setHour(day, "to", e.target.value)}
                        className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                      {/* TODO: Split hours (e.g. 09:00–12:00 and 14:00–17:00) — not implemented yet */}
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">Closed all day</span>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 4 · Booking Rules                                                  */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={CalendarClock}
            title="Booking Rules"
            description="Controls how and when the AI can accept bookings on your behalf."
          />
          <CardContent className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <FieldRow label="Booking Interval" hint="Appointments are created in these time blocks.">
                <StyledSelect value={data.bookingInterval} onChange={(v) => set("bookingInterval", v)}
                  options={[{ value: "15", label: "15 minutes" }, { value: "30", label: "30 minutes" }, { value: "45", label: "45 minutes" }, { value: "60", label: "60 minutes" }]} />
              </FieldRow>
              <FieldRow label="Buffer Between Appointments" hint="Cool-down time blocked after each booking.">
                <StyledSelect value={data.bufferTime} onChange={(v) => set("bufferTime", v)}
                  options={[{ value: "0", label: "No buffer" }, { value: "5", label: "5 minutes" }, { value: "10", label: "10 minutes" }, { value: "15", label: "15 minutes" }, { value: "30", label: "30 minutes" }]} />
              </FieldRow>
              <FieldRow label="Minimum Notice Before Booking" hint="How far ahead a customer must book.">
                <StyledSelect value={data.minNotice} onChange={(v) => set("minNotice", v)}
                  options={[{ value: "0", label: "No minimum" }, { value: "30", label: "30 minutes" }, { value: "60", label: "1 hour" }, { value: "120", label: "2 hours" }, { value: "240", label: "4 hours" }, { value: "1440", label: "24 hours" }, { value: "2880", label: "48 hours" }]} />
              </FieldRow>
              <FieldRow label="Maximum Advance Booking Window" hint="How far ahead customers can book.">
                <StyledSelect value={data.maxAdvance} onChange={(v) => set("maxAdvance", v)}
                  options={[{ value: "7", label: "1 week" }, { value: "14", label: "2 weeks" }, { value: "30", label: "1 month" }, { value: "60", label: "2 months" }, { value: "90", label: "3 months" }, { value: "180", label: "6 months" }]} />
              </FieldRow>
              <FieldRow label="Cancellation Notice Period" hint="Minimum notice to cancel without penalty.">
                <StyledSelect value={data.cancellationNotice} onChange={(v) => set("cancellationNotice", v)}
                  options={[{ value: "12", label: "12 hours" }, { value: "24", label: "24 hours" }, { value: "48", label: "48 hours" }, { value: "72", label: "72 hours" }]} />
              </FieldRow>
            </div>
            <div className="border rounded-lg overflow-hidden">
              <ToggleRow label="Allow Same-Day Bookings" description="Customers can book for today if slots are still available" checked={data.allowSameDay} onCheckedChange={(v) => set("allowSameDay", v)} />
              <ToggleRow label="Require Deposit" description="Customers must pay a deposit when booking via the AI" checked={data.requireDeposit} onCheckedChange={(v) => set("requireDeposit", v)} />
            </div>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 5 · AI Receptionist Instructions                                   */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={Bot}
            title="AI Receptionist Instructions"
            description="Teach the AI how to represent your business in every customer conversation."
          />
          <CardContent className="space-y-5">
            <FieldRow label="Greeting Message" hint="The opening line the AI uses when a new conversation starts.">
              <Textarea value={data.greeting} onChange={(e) => set("greeting", e.target.value)}
                placeholder="Hi there! Welcome to The Style Studio. How can I help you today? 😊"
                className="resize-none" rows={2} />
            </FieldRow>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Business Tone</Label>
              <div className="flex gap-2 flex-wrap">
                {(["friendly", "professional", "luxury", "relaxed"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => set("tone", t)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors capitalize focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 ${
                      data.tone === t ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent text-foreground"
                    }`}>
                    {t}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Controls the language and personality the AI uses with customers.</p>
            </div>

            <FieldRow label="Custom Instructions" hint="Specific rules or behaviours for the AI to follow.">
              <Textarea value={data.customInstructions} onChange={(e) => set("customInstructions", e.target.value)}
                placeholder="Always ask if the customer is new or returning before suggesting services. If they want a colour treatment, check whether they need a patch test first."
                className="resize-none" rows={4} />
            </FieldRow>

            <div className="grid gap-5 sm:grid-cols-2">
              <FieldRow label="Things the AI Should Always Say" hint="One per line.">
                <Textarea value={data.alwaysSay} onChange={(e) => set("alwaysSay", e.target.value)}
                  placeholder={"Always mention our free parking on Station Road.\nAlways confirm the appointment with the exact time and stylist name."}
                  className="resize-none" rows={4} />
              </FieldRow>
              <FieldRow label="Things the AI Should Never Say" hint="One per line.">
                <Textarea value={data.neverSay} onChange={(e) => set("neverSay", e.target.value)}
                  placeholder={"Never mention competitor salons.\nNever quote prices not on our published menu.\nNever promise same-day slots without checking the rota."}
                  className="resize-none" rows={4} />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 6 · Policies                                                       */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={FileText}
            title="Policies"
            description="The AI references these when customers ask about cancellations, deposits and late arrivals."
          />
          <CardContent>
            <div className="grid gap-5 sm:grid-cols-2">
              <FieldRow label="Cancellation Policy">
                <Textarea value={data.cancellationPolicy} onChange={(e) => set("cancellationPolicy", e.target.value)}
                  placeholder="Cancellations must be made at least 24 hours in advance. Late cancellations may be charged 50% of the service price."
                  className="resize-none" rows={4} />
              </FieldRow>
              <FieldRow label="Late Arrival Policy">
                <Textarea value={data.lateArrivalPolicy} onChange={(e) => set("lateArrivalPolicy", e.target.value)}
                  placeholder="Clients arriving more than 15 minutes late may have their appointment shortened or need to rebook. We'll always try to accommodate where possible."
                  className="resize-none" rows={4} />
              </FieldRow>
              <FieldRow label="No-Show Policy">
                <Textarea value={data.noShowPolicy} onChange={(e) => set("noShowPolicy", e.target.value)}
                  placeholder="No-shows will be charged 100% of the service price. After two no-shows, a deposit will be required for future bookings."
                  className="resize-none" rows={4} />
              </FieldRow>
              <FieldRow label="Deposit & Refund Policy">
                <Textarea value={data.depositRefundPolicy} onChange={(e) => set("depositRefundPolicy", e.target.value)}
                  placeholder="Deposits are non-refundable but can be transferred to another date once, provided 48 hours notice is given."
                  className="resize-none" rows={4} />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 7 · Contact Channels                                               */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={MessageSquare}
            title="Contact Channels"
            description="Enable the channels your business uses. Full integration setup coming soon."
          />
          <CardContent>
            <div className="border rounded-lg overflow-hidden">
              <ToggleRow label="WhatsApp" description="Customers can message and book via WhatsApp" checked={data.channels.whatsapp} onCheckedChange={(v) => setChannel("whatsapp", v)} />
              <ToggleRow label="Facebook Messenger" description="The AI monitors and responds to your Facebook page messages" checked={data.channels.messenger} onCheckedChange={(v) => setChannel("messenger", v)} />
              <ToggleRow label="SMS" description="Accept booking requests and queries via text message" checked={data.channels.sms} onCheckedChange={(v) => setChannel("sms", v)} />
              <ToggleRow label="Instagram DMs" description="The AI monitors and responds to Instagram direct messages" checked={data.channels.instagram} onCheckedChange={(v) => setChannel("instagram", v)} />
              <ToggleRow label="Website Chat" description="Embed an AI chat widget directly on your website" checked={data.channels.websiteChat} onCheckedChange={(v) => setChannel("websiteChat", v)} />
            </div>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 8 · Notifications                                                  */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <Card className="shadow-sm">
          <SectionHeader
            icon={Bell}
            title="Notifications"
            description="Choose when to be notified about activity in your business."
          />
          <CardContent>
            <div className="border rounded-lg overflow-hidden">
              <ToggleRow label="New Bookings" description="Notify me when a new appointment is confirmed" checked={data.notifyNewBookings} onCheckedChange={(v) => set("notifyNewBookings", v)} />
              <ToggleRow label="Cancellations" description="Notify me when an appointment is cancelled" checked={data.notifyCancellations} onCheckedChange={(v) => set("notifyCancellations", v)} />
              <ToggleRow label="AI Approval Requests" description="Notify me when the AI needs my sign-off on a booking" checked={data.notifyAiApprovals} onCheckedChange={(v) => set("notifyAiApprovals", v)} />
              <ToggleRow label="Daily Summary" description="Receive an end-of-day summary of bookings, revenue and AI activity" checked={data.dailySummary} onCheckedChange={(v) => set("dailySummary", v)} />
              <ToggleRow label="Weekly Report" description="Receive a weekly overview of revenue, bookings and AI performance" checked={data.weeklyReport} onCheckedChange={(v) => set("weeklyReport", v)} />
            </div>
          </CardContent>
        </Card>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 9 · Test Your AI                                                   */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TestYourAI data={data} />

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 10 · AI Knowledge Preview (collapsible)                            */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <AIKnowledgePreview data={data} />

        {/* Bottom padding */}
        <div className="pb-6" />

      </div>
    </PageContainer>
  );
}
