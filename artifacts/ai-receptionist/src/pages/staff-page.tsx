import { useState } from "react";
import {
  Plus, Phone, Mail, Clock, Edit2, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/layout/page-container";
import { useStaff } from "@/contexts/staff-context";
import {
  ALL_DAYS, STAFF_COLORS, StaffMember, WorkingDay, DEFAULT_AVAILABILITY,
} from "@/data/staff";
import { StaffProfileSheet } from "@/components/staff/staff-profile-sheet";

// ─── Form state ───────────────────────────────────────────────────────────────
interface StaffForm {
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
}

const defaultForm = (): StaffForm => ({
  name: "",
  role: "",
  phone: "",
  email: "",
  workingDays: ["monday","tuesday","wednesday","thursday","friday"],
  workingHoursStart: "09:00",
  workingHoursEnd: "18:00",
  services: [],
  colorHex: STAFF_COLORS[0].hex,
  active: true,
});

// ─── Staff Card ───────────────────────────────────────────────────────────────
function StaffCard({
  member,
  onView,
  onEdit,
  onToggle,
}: {
  member: StaffMember;
  onView: (m: StaffMember) => void;
  onEdit: (m: StaffMember) => void;
  onToggle: (m: StaffMember) => void;
}) {
  return (
    <div
      className={`bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col cursor-pointer transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${!member.active ? "opacity-60" : ""}`}
      role="button"
      tabIndex={0}
      onClick={() => onView(member)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onView(member); }}
    >
      {/* Colour bar */}
      <div className="h-1.5 shrink-0" style={{ backgroundColor: member.colorHex }} />

      <div className="p-5 flex flex-col gap-4 flex-1">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
              style={{ backgroundColor: member.colorHex }}
            >
              {member.name.charAt(0)}
            </div>
            <div>
              <h3 className="font-semibold text-base leading-tight">{member.name}</h3>
              <p className="text-sm text-muted-foreground">{member.role}</p>
            </div>
          </div>
          <Badge variant={member.active ? "default" : "secondary"} className="shrink-0">
            {member.active ? "Active" : "Inactive"}
          </Badge>
        </div>

        {/* Contact */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span>{member.phone}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{member.email}</span>
          </div>
        </div>

        {/* Working days */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Working Days
          </p>
          <div className="flex gap-1 flex-wrap">
            {ALL_DAYS.map((d) => (
              <span
                key={d.key}
                className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                style={
                  member.workingDays.includes(d.key)
                    ? { backgroundColor: member.colorHex, color: "#fff" }
                    : { backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }
                }
              >
                {d.short}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {member.workingHoursStart} – {member.workingHoursEnd}
          </div>
        </div>

        {/* Services */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Services
          </p>
          <div className="flex flex-wrap gap-1">
            {member.services.slice(0, 3).map((s) => (
              <span key={s} className="text-[11px] bg-muted text-muted-foreground rounded px-2 py-0.5">
                {s}
              </span>
            ))}
            {member.services.length > 3 && (
              <span className="text-[11px] bg-muted text-muted-foreground rounded px-2 py-0.5">
                +{member.services.length - 3} more
              </span>
            )}
            {member.services.length === 0 && (
              <span className="text-[11px] text-muted-foreground italic">None set</span>
            )}
          </div>
        </div>

        {/* Actions — stopPropagation so card click doesn't fire */}
        <div
          className="flex gap-2 pt-3 border-t border-border mt-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onEdit(member)}
          >
            <Edit2 className="h-3.5 w-3.5 mr-1.5" /> Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onToggle(member)}
          >
            {member.active ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StaffPage() {
  const { staff, addStaff, updateStaff } = useStaff();

  // Profile sheet
  const [profileMemberId, setProfileMemberId] = useState<number | null>(null);
  const profileMember = staff.find((s) => s.id === profileMemberId) ?? null;

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [form, setForm] = useState<StaffForm>(defaultForm);
  const [serviceInput, setServiceInput] = useState("");

  const openAdd = () => {
    setEditingMember(null);
    setForm(defaultForm());
    setServiceInput("");
    setModalOpen(true);
  };

  const openEdit = (m: StaffMember) => {
    setEditingMember(m);
    setForm({
      name: m.name,
      role: m.role,
      phone: m.phone,
      email: m.email,
      workingDays: [...m.workingDays],
      workingHoursStart: m.workingHoursStart,
      workingHoursEnd: m.workingHoursEnd,
      services: [...m.services],
      colorHex: m.colorHex,
      active: m.active,
    });
    setServiceInput("");
    setModalOpen(true);
  };

  const handleToggle = (m: StaffMember) => {
    updateStaff({ ...m, active: !m.active });
  };

  const toggleDay = (day: WorkingDay) => {
    setForm((f) => ({
      ...f,
      workingDays: f.workingDays.includes(day)
        ? f.workingDays.filter((d) => d !== day)
        : [...f.workingDays, day],
    }));
  };

  const addService = () => {
    const s = serviceInput.trim();
    if (s && !form.services.includes(s)) {
      setForm((f) => ({ ...f, services: [...f.services, s] }));
    }
    setServiceInput("");
  };

  const removeService = (s: string) => {
    setForm((f) => ({ ...f, services: f.services.filter((x) => x !== s) }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMember) {
      updateStaff({ ...editingMember, ...form });
    } else {
      const newId = Math.max(0, ...staff.map((s) => s.id)) + 1;
      addStaff({
        id: newId,
        ...form,
        availability: DEFAULT_AVAILABILITY,
        notes: "",
      });
    }
    setModalOpen(false);
    setEditingMember(null);
  };

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage your team — {staff.filter((s) => s.active).length} active member
            {staff.filter((s) => s.active).length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" /> Add Staff Member
        </Button>
      </div>

      {/* Staff grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {staff.map((member) => (
          <StaffCard
            key={member.id}
            member={member}
            onView={(m) => setProfileMemberId(m.id)}
            onEdit={openEdit}
            onToggle={handleToggle}
          />
        ))}
        {staff.length === 0 && (
          <div className="col-span-full flex items-center justify-center h-48 border-2 border-dashed rounded-xl text-muted-foreground">
            No staff members yet — click "Add Staff Member" to get started.
          </div>
        )}
      </div>

      {/* Profile Sheet */}
      <StaffProfileSheet
        member={profileMember}
        onClose={() => setProfileMemberId(null)}
        onEdit={(m) => {
          setProfileMemberId(null);
          openEdit(m);
        }}
      />

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={(o) => { if (!o) setModalOpen(false); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingMember ? "Edit Staff Member" : "Add Staff Member"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5 pt-1">
            {/* Name + Role */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Name *</Label>
                <Input
                  required
                  placeholder="e.g. Sarah"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role / Job Title *</Label>
                <Input
                  required
                  placeholder="e.g. Senior Stylist"
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                />
              </div>
            </div>

            {/* Phone + Email */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  placeholder="07700 900000"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="name@salon.com"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
            </div>

            {/* Working Days */}
            <div className="space-y-1.5">
              <Label>Working Days</Label>
              <div className="flex gap-1.5 flex-wrap">
                {ALL_DAYS.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => toggleDay(d.key)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                      form.workingDays.includes(d.key)
                        ? "text-white border-transparent"
                        : "bg-white text-muted-foreground border-border hover:border-primary"
                    }`}
                    style={
                      form.workingDays.includes(d.key)
                        ? { backgroundColor: form.colorHex, borderColor: form.colorHex }
                        : {}
                    }
                  >
                    {d.short}
                  </button>
                ))}
              </div>
            </div>

            {/* Working Hours */}
            <div className="space-y-1.5">
              <Label>Working Hours</Label>
              <div className="flex items-center gap-3">
                <Input
                  type="time"
                  value={form.workingHoursStart}
                  onChange={(e) => setForm((f) => ({ ...f, workingHoursStart: e.target.value }))}
                  className="flex-1"
                />
                <span className="text-muted-foreground text-sm">to</span>
                <Input
                  type="time"
                  value={form.workingHoursEnd}
                  onChange={(e) => setForm((f) => ({ ...f, workingHoursEnd: e.target.value }))}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Services */}
            <div className="space-y-1.5">
              <Label>Services They Can Perform</Label>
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
              {form.services.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {form.services.map((s) => (
                    <span
                      key={s}
                      className="flex items-center gap-1 text-xs bg-muted text-muted-foreground rounded-full px-2.5 py-1"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() => removeService(s)}
                        className="hover:text-foreground transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Calendar Colour */}
            <div className="space-y-1.5">
              <Label>Calendar Colour</Label>
              <div className="flex gap-2 flex-wrap">
                {STAFF_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => setForm((f) => ({ ...f, colorHex: c.hex }))}
                    className="w-8 h-8 rounded-full transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c.hex,
                      boxShadow: form.colorHex === c.hex
                        ? `0 0 0 2px white, 0 0 0 4px ${c.hex}`
                        : undefined,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Active toggle */}
            <div className="flex items-center gap-3">
              <input
                id="active-toggle"
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                className="h-4 w-4 rounded border-border"
              />
              <Label htmlFor="active-toggle" className="cursor-pointer">
                Mark as Active
              </Label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                {editingMember ? "Save Changes" : "Add Staff Member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
