import { useState, useMemo, useEffect } from "react";
import { format, parseISO } from "date-fns";
import {
  Plus, Search, Users, StickyNote,
  ChevronUp, ChevronDown, ChevronsUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CustomerSheet } from "@/components/customers/customer-sheet";
import {
  type Customer, type CustomerStatus,
  CUSTOMER_STATUS_CONFIG,
  customerAvatarColor, getLastVisitDate, getNextVisitDate, getTotalVisits,
} from "@/data/customers";
import { useStaff } from "@/contexts/staff-context";
import { useAuth } from "@/contexts/auth-context";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(d: string | null): string {
  if (!d) return "—";
  try { return format(parseISO(d), "d MMM yyyy"); }
  catch { return "—"; }
}

function fmtDateShort(d: string | null): string {
  if (!d) return "—";
  try { return format(parseISO(d), "d MMM"); }
  catch { return "—"; }
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: CustomerStatus }) {
  const cfg = CUSTOMER_STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full text-[11px] font-semibold px-2.5 py-0.5 whitespace-nowrap ${cfg.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cfg.dot }} />
      {cfg.label}
    </span>
  );
}

// ─── Sort types ───────────────────────────────────────────────────────────────

type SortKey = "name" | "lastVisit" | "nextVisit" | "visits";
type SortDir = "asc" | "desc";

// ─── Add customer dialog ──────────────────────────────────────────────────────

interface AddForm {
  name: string;
  phone: string;
  email: string;
  status: CustomerStatus;
}
const defaultAddForm = (): AddForm => ({ name: "", phone: "", email: "", status: "new" });

function AddCustomerDialog({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (c: Customer) => void;
}) {
  const [form, setForm] = useState<AddForm>(defaultAddForm());
  const patch = (p: Partial<AddForm>) => setForm(f => ({ ...f, ...p }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onAdd({
      id: Date.now(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      status: form.status,
      createdAt: new Date().toISOString(),
    });
    setForm(defaultAddForm());
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Add Customer</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label>Full Name <span className="text-destructive">*</span></Label>
            <Input
              required
              placeholder="e.g. Jane Smith"
              value={form.name}
              onChange={e => patch({ name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phone <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Input
              type="tel"
              placeholder="07700 000000"
              value={form.phone}
              onChange={e => patch({ phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Email <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Input
              type="email"
              placeholder="jane@example.com"
              value={form.email}
              onChange={e => patch({ email: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={v => patch({ status: v as CustomerStatus })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["new", "active", "vip", "inactive"] as CustomerStatus[]).map(s => (
                  <SelectItem key={s} value={s}>{CUSTOMER_STATUS_CONFIG[s].label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Add Customer</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Customer row ─────────────────────────────────────────────────────────────

function CustomerRow({
  customer,
  onClick,
}: {
  customer: Customer;
  onClick: () => void;
}) {
  const { staff } = useStaff();
  const color    = customerAvatarColor(customer.id);
  const initials = customer.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const lastVisit = getLastVisitDate(customer.id);
  const nextVisit = getNextVisitDate(customer.id);
  const visits    = getTotalVisits(customer.id);
  const hasNotes  = !!(customer.internalNotes || customer.hairColourNotes || customer.allergies || customer.preferences);
  const prefStaff = staff.find(s => s.id === customer.preferredStaffId);

  return (
    <tr
      className="group border-b border-border hover:bg-muted/40 cursor-pointer transition-colors"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") onClick(); }}
    >
      {/* Customer */}
      <td className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
            style={{ backgroundColor: color }}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{customer.name}</p>
            <p className="text-xs text-muted-foreground truncate">{customer.email || "—"}</p>
          </div>
        </div>
      </td>

      {/* Phone */}
      <td className="px-4 py-3.5 text-sm text-muted-foreground whitespace-nowrap">
        {customer.phone || "—"}
      </td>

      {/* Status */}
      <td className="px-4 py-3.5">
        <StatusBadge status={customer.status} />
      </td>

      {/* Preferred staff */}
      <td className="px-4 py-3.5 text-sm text-muted-foreground whitespace-nowrap hidden lg:table-cell">
        {prefStaff
          ? <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: prefStaff.colorHex }} />
              {prefStaff.name}
            </span>
          : "—"}
      </td>

      {/* Last visit */}
      <td className="px-4 py-3.5 text-sm text-muted-foreground whitespace-nowrap hidden md:table-cell">
        {fmtDateShort(lastVisit)}
      </td>

      {/* Next visit */}
      <td className="px-4 py-3.5 whitespace-nowrap hidden md:table-cell">
        {nextVisit
          ? <span className="text-sm font-medium text-blue-700">{fmtDateShort(nextVisit)}</span>
          : <span className="text-sm text-muted-foreground">—</span>}
      </td>

      {/* Visits */}
      <td className="px-4 py-3.5 text-sm text-center text-foreground font-medium hidden sm:table-cell">
        {visits}
      </td>

      {/* Notes indicator */}
      <td className="px-4 py-3.5 text-center">
        {hasNotes && (
          <span title="Has notes">
            <StickyNote className="h-3.5 w-3.5 text-amber-500 mx-auto" />
          </span>
        )}
      </td>
    </tr>
  );
}

// ─── Sortable column header ───────────────────────────────────────────────────

function SortTh({
  label,
  sortKey,
  currentKey,
  dir,
  onSort,
  className = "",
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  dir: SortDir;
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = currentKey === sortKey;
  const Icon   = active ? (dir === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;
  return (
    <th
      className={`px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors whitespace-nowrap ${className}`}
      onClick={() => onSort(sortKey)}
    >
      <span className="flex items-center gap-1">
        {label}
        <Icon className={`h-3 w-3 ${active ? "text-foreground" : "text-muted-foreground/50"}`} />
      </span>
    </th>
  );
}

// ─── Summary stat card ────────────────────────────────────────────────────────

function SummaryCard({ value, label, cls = "" }: { value: number | string; label: string; cls?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3.5 flex items-center gap-3">
      <div className={`text-2xl font-bold ${cls}`}>{value}</div>
      <div className="text-xs text-muted-foreground leading-snug">{label}</div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const STATUS_FILTERS: { value: CustomerStatus | "all"; label: string }[] = [
  { value: "all",      label: "All" },
  { value: "vip",      label: "VIP" },
  { value: "active",   label: "Active" },
  { value: "new",      label: "New" },
  { value: "inactive", label: "Inactive" },
];

function customersKey(userId: string): string {
  return `customers-${userId}`;
}

export default function CustomersPage() {
  const { user } = useAuth();
  const userId = user!.id;

  const [customers, setCustomers] = useState<Customer[]>(() => {
    try {
      const raw = localStorage.getItem(customersKey(userId));
      return raw ? (JSON.parse(raw) as Customer[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(customersKey(userId), JSON.stringify(customers));
  }, [customers, userId]);

  const [search, setSearch]                 = useState("");
  const [statusFilter, setStatusFilter]     = useState<CustomerStatus | "all">("all");
  const [sortKey, setSortKey]               = useState<SortKey>("name");
  const [sortDir, setSortDir]               = useState<SortDir>("asc");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [addOpen, setAddOpen]               = useState(false);

  // Search + filter
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter(c => {
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q);
      const matchStatus = statusFilter === "all" || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [customers, search, statusFilter]);

  // Sort
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === "lastVisit") {
        const aL = getLastVisitDate(a.id) ?? "";
        const bL = getLastVisitDate(b.id) ?? "";
        cmp = aL.localeCompare(bL);
      } else if (sortKey === "nextVisit") {
        const aN = getNextVisitDate(a.id) ?? "9999";
        const bN = getNextVisitDate(b.id) ?? "9999";
        cmp = aN.localeCompare(bN);
      } else if (sortKey === "visits") {
        cmp = getTotalVisits(a.id) - getTotalVisits(b.id);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  };

  const handleSaveCustomer = (updated: Customer) => {
    setCustomers(prev => prev.map(c => c.id === updated.id ? updated : c));
    if (selectedCustomer?.id === updated.id) setSelectedCustomer(updated);
  };

  const handleAddCustomer = (c: Customer) => {
    setCustomers(prev => [...prev, c]);
  };

  // Summary counts
  const counts = useMemo(() => ({
    total:    customers.length,
    vip:      customers.filter(c => c.status === "vip").length,
    active:   customers.filter(c => c.status === "active" || c.status === "vip").length,
    upcoming: customers.filter(c => !!getNextVisitDate(c.id)).length,
  }), [customers]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* ── Top bar ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 px-6 md:px-8 pt-6 pb-0 space-y-4">
        {/* Title row */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {counts.total} {counts.total === 1 ? "customer" : "customers"} · {counts.vip} VIP
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)} className="shrink-0 gap-1.5">
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryCard value={counts.total}    label="Total customers" />
          <SummaryCard value={counts.active}   label="Active & VIP" cls="text-emerald-600" />
          <SummaryCard value={counts.vip}      label="VIP customers" cls="text-amber-600" />
          <SummaryCard value={counts.upcoming} label="Upcoming visits" cls="text-blue-600" />
        </div>

        {/* Search + status filter */}
        <div className="flex items-center gap-3 flex-wrap pb-4">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-9"
              placeholder="Search by name, email or phone…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {/* Status filter chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {STATUS_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setStatusFilter(f.value)}
                className={`rounded-full text-xs font-medium px-3 py-1.5 border transition-all ${
                  statusFilter === f.value
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background text-muted-foreground border-border hover:border-foreground/30 hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Table ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto px-6 md:px-8 pb-8">
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-xl text-muted-foreground gap-3">
            <Users className="h-10 w-10 text-muted-foreground/30" />
            <div className="text-center">
              <p className="text-sm font-medium">No customers found</p>
              {search && <p className="text-xs mt-1">Try adjusting your search</p>}
            </div>
            {!search && (
              <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />Add your first customer
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden bg-card">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <SortTh label="Customer"  sortKey="name"       currentKey={sortKey} dir={sortDir} onSort={handleSort} className="min-w-[200px]" />
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Phone</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap hidden lg:table-cell">Preferred Staff</th>
                  <SortTh label="Last Visit"  sortKey="lastVisit"  currentKey={sortKey} dir={sortDir} onSort={handleSort} className="hidden md:table-cell" />
                  <SortTh label="Next Visit"  sortKey="nextVisit"  currentKey={sortKey} dir={sortDir} onSort={handleSort} className="hidden md:table-cell" />
                  <SortTh label="Visits"      sortKey="visits"     currentKey={sortKey} dir={sortDir} onSort={handleSort} className="text-center hidden sm:table-cell" />
                  <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" title="Notes">
                    <StickyNote className="h-3.5 w-3.5 mx-auto" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(c => (
                  <CustomerRow
                    key={c.id}
                    customer={c}
                    onClick={() => setSelectedCustomer(c)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Customer profile sheet ───────────────────────────────────────────── */}
      <CustomerSheet
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        onSave={handleSaveCustomer}
      />

      {/* ── Add customer dialog ──────────────────────────────────────────────── */}
      <AddCustomerDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={handleAddCustomer}
      />
    </div>
  );
}
