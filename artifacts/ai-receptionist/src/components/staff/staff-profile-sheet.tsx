import { useState, useEffect } from "react";
import { Edit2, Phone, Mail, X } from "lucide-react";
import {
  Sheet, SheetContent,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/contexts/staff-context";
import {
  ALL_DAYS,
  STAFF_COLORS,
  StaffMember,
  WorkingDay,
  DayAvailability,
  WeeklyAvailability,
} from "@/data/staff";

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  member: StaffMember | null;
  onClose: () => void;
  onEdit: (m: StaffMember) => void;
}

// ─── Helper: small info field ─────────────────────────────────────────────────
function InfoField({
  label,
  value,
  icon,
  swatch,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  swatch?: string;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="flex items-center gap-1.5 text-sm font-medium">
        {swatch && (
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 inline-block"
            style={{ backgroundColor: swatch }}
          />
        )}
        {icon && <span className="text-muted-foreground">{icon}</span>}
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}

// ─── Main Sheet ───────────────────────────────────────────────────────────────
export function StaffProfileSheet({ member, onClose, onEdit }: Props) {
  const { updateStaff } = useStaff();

  const [availability, setAvailability] = useState<WeeklyAvailability | null>(null);
  const [services, setServices] = useState<string[]>([]);
  const [serviceInput, setServiceInput] = useState("");
  const [notes, setNotes] = useState("");
  const [availSaved, setAvailSaved] = useState(false);
  const [servicesSaved, setServicesSaved] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  useEffect(() => {
    if (member) {
      setAvailability({ ...member.availability });
      setServices([...member.services]);
      setNotes(member.notes ?? "");
      setAvailSaved(false);
      setServicesSaved(false);
      setNotesSaved(false);
    }
  }, [member?.id]);

  if (!member || !availability) return null;

  const colorName = STAFF_COLORS.find((c) => c.hex === member.colorHex)?.name ?? "Custom";

  // ── Save handlers ─────────────────────────────────────────────────────────
  const saveAvailability = () => {
    const enabledDays = ALL_DAYS.filter((d) => availability[d.key].enabled);
    const workingDays = enabledDays.map((d) => d.key);
    const starts = enabledDays.map((d) => availability[d.key].start);
    const ends = enabledDays.map((d) => availability[d.key].end);
    const workingHoursStart = starts.length > 0
      ? starts.reduce((a, b) => (a < b ? a : b))
      : "09:00";
    const workingHoursEnd = ends.length > 0
      ? ends.reduce((a, b) => (a > b ? a : b))
      : "18:00";
    updateStaff({ ...member, availability, workingDays, workingHoursStart, workingHoursEnd });
    setAvailSaved(true);
    setTimeout(() => setAvailSaved(false), 2000);
  };

  const saveServices = () => {
    updateStaff({ ...member, services });
    setServicesSaved(true);
    setTimeout(() => setServicesSaved(false), 2000);
  };

  const saveNotes = () => {
    updateStaff({ ...member, notes });
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2000);
  };

  // ── Availability helpers ───────────────────────────────────────────────────
  const updateDay = (day: WorkingDay, patch: Partial<DayAvailability>) => {
    setAvailability((prev) =>
      prev ? { ...prev, [day]: { ...prev[day], ...patch } } : prev,
    );
  };

  // ── Services helpers ───────────────────────────────────────────────────────
  const addService = () => {
    const s = serviceInput.trim();
    if (s && !services.includes(s)) setServices((p) => [...p, s]);
    setServiceInput("");
  };

  return (
    <Sheet open={!!member} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[560px] p-0 flex flex-col gap-0 overflow-hidden"
      >
        {/* ── Profile header ───────────────────────────────────────────────── */}
        <div
          className="flex items-center gap-4 px-6 py-5 border-b border-border shrink-0"
          style={{ borderTop: `4px solid ${member.colorHex}` }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
            style={{ backgroundColor: member.colorHex }}
          >
            {member.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold leading-tight">{member.name}</h2>
              <Badge variant={member.active ? "default" : "secondary"} className="shrink-0">
                {member.active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground truncate">{member.role}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => onEdit(member)}
          >
            <Edit2 className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
        </div>

        {/* ── Tabs ─────────────────────────────────────────────────────────── */}
        <Tabs defaultValue="general" className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div className="px-6 pt-3 pb-0 shrink-0 border-b border-border">
            <TabsList className="h-9 bg-transparent p-0 gap-0 w-full justify-start rounded-none">
              {["general", "availability", "timeoff", "services", "notes"].map((t) => (
                <TabsTrigger
                  key={t}
                  value={t}
                  className="capitalize rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-3 pb-2.5 text-sm"
                >
                  {t === "timeoff" ? "Time Off" : t.charAt(0).toUpperCase() + t.slice(1)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {/* ── General ──────────────────────────────────────────────────── */}
          <TabsContent
            value="general"
            className="flex-1 overflow-y-auto px-6 py-5 mt-0"
          >
            <div className="grid grid-cols-2 gap-x-8 gap-y-5">
              <InfoField label="Name" value={member.name} />
              <InfoField label="Role / Job Title" value={member.role || "—"} />
              <InfoField
                label="Phone"
                value={member.phone || "—"}
                icon={<Phone className="h-3.5 w-3.5" />}
              />
              <InfoField
                label="Email"
                value={member.email || "—"}
                icon={<Mail className="h-3.5 w-3.5" />}
              />
              <InfoField
                label="Calendar Colour"
                value={colorName}
                swatch={member.colorHex}
              />
              <InfoField
                label="Status"
                value={member.active ? "Active" : "Inactive"}
              />
            </div>
          </TabsContent>

          {/* ── Availability ─────────────────────────────────────────────── */}
          <TabsContent
            value="availability"
            className="flex-1 overflow-y-auto px-6 py-5 mt-0"
          >
            <div className="space-y-2.5">
              {ALL_DAYS.map(({ key, label }) => {
                const day = availability[key];
                return (
                  <div
                    key={key}
                    className={`rounded-lg border border-border transition-opacity ${day.enabled ? "bg-card" : "bg-muted/30"}`}
                  >
                    {/* Day header row */}
                    <div className="flex items-center gap-3 px-4 py-3">
                      <span className="w-24 text-sm font-medium shrink-0">{label}</span>
                      <Switch
                        checked={day.enabled}
                        onCheckedChange={(v) => updateDay(key, { enabled: v })}
                      />
                      <span className="text-xs text-muted-foreground">
                        {day.enabled ? "Working" : "Day off"}
                      </span>
                    </div>

                    {/* Time fields — only when working */}
                    {day.enabled && (
                      <div className="px-4 pb-4 pt-0 grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Start time</Label>
                          <Input
                            type="time"
                            className="h-8 text-sm"
                            value={day.start}
                            onChange={(e) => updateDay(key, { start: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Finish time</Label>
                          <Input
                            type="time"
                            className="h-8 text-sm"
                            value={day.end}
                            onChange={(e) => updateDay(key, { end: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Lunch start</Label>
                          <Input
                            type="time"
                            className="h-8 text-sm"
                            value={day.lunchStart}
                            onChange={(e) => updateDay(key, { lunchStart: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Lunch end</Label>
                          <Input
                            type="time"
                            className="h-8 text-sm"
                            value={day.lunchEnd}
                            onChange={(e) => updateDay(key, { lunchEnd: e.target.value })}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pt-5">
              <Button onClick={saveAvailability} className="w-full">
                {availSaved ? "Saved ✓" : "Save Availability"}
              </Button>
            </div>
          </TabsContent>

          {/* ── Time Off ─────────────────────────────────────────────────── */}
          <TabsContent
            value="timeoff"
            className="flex-1 overflow-y-auto px-6 py-5 mt-0"
          >
            <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed rounded-xl text-center gap-2">
              <p className="font-medium text-sm text-muted-foreground">
                Holiday & time off management
              </p>
              <p className="text-xs text-muted-foreground/70">Coming soon</p>
            </div>
          </TabsContent>

          {/* ── Services ─────────────────────────────────────────────────── */}
          <TabsContent
            value="services"
            className="flex-1 overflow-y-auto px-6 py-5 mt-0 space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              Services this staff member is trained to perform.
            </p>

            <div className="flex gap-2">
              <Input
                placeholder="e.g. Cut & Blow Dry"
                value={serviceInput}
                onChange={(e) => setServiceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); addService(); }
                }}
              />
              <Button type="button" variant="outline" onClick={addService}>
                Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 min-h-[2rem]">
              {services.map((s) => (
                <span
                  key={s}
                  className="flex items-center gap-1.5 text-sm bg-muted text-foreground rounded-full px-3 py-1"
                >
                  {s}
                  <button
                    type="button"
                    onClick={() => setServices((p) => p.filter((x) => x !== s))}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {services.length === 0 && (
                <p className="text-sm text-muted-foreground italic">No services assigned yet.</p>
              )}
            </div>

            <Button onClick={saveServices} className="w-full">
              {servicesSaved ? "Saved ✓" : "Save Services"}
            </Button>
          </TabsContent>

          {/* ── Notes ────────────────────────────────────────────────────── */}
          <TabsContent
            value="notes"
            className="flex-1 overflow-y-auto px-6 py-5 mt-0 space-y-3"
          >
            <p className="text-sm text-muted-foreground">
              Internal notes about this staff member — not visible to customers.
            </p>
            <Textarea
              placeholder="Add notes here…"
              className="min-h-[200px] resize-none"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Button onClick={saveNotes} className="w-full">
              {notesSaved ? "Saved ✓" : "Save Notes"}
            </Button>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
