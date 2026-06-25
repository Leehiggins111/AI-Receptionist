import { useMemo, useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import {
  buildAiBrainContext,
  queryCustomerByName,
  queryStaffForService,
  queryLapsedCustomers,
  queryCustomersNeedingPatchTest,
  queryCancellationFillCandidates,
  queryCustomerPreferredStylist,
  queryBestCancellationFills,
  type AiBrainContext,
} from "@/lib/ai-brain";
import {
  DEMO_CUSTOMERS,
  DEMO_CUSTOMER_APPOINTMENTS,
  DEMO_CUSTOMER_MESSAGES,
} from "@/data/customers";
import { DEMO_STAFF } from "@/data/staff";
import { DEMO_SERVICES } from "@/data/services";
import { DEMO_TIME_OFF } from "@/data/time-off";
import { format, addDays } from "date-fns";
import {
  Brain,
  CheckCircle2,
  Users,
  Scissors,
  UserCog,
  CalendarDays,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Zap,
  BookOpen,
  ChevronRight,
  RefreshCw,
  Droplets,
  TrendingDown,
  Star,
  Phone,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStaff } from "@/contexts/staff-context";
import { useRota } from "@/contexts/rota-context";
import { useTimeOff } from "@/contexts/time-off-context";

// ─── Sub-components ────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = "blue",
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color?: "blue" | "purple" | "green" | "amber";
}) {
  const colors = {
    blue:   "bg-blue-50 text-blue-600 border-blue-100",
    purple: "bg-purple-50 text-purple-600 border-purple-100",
    green:  "bg-emerald-50 text-emerald-600 border-emerald-100",
    amber:  "bg-amber-50 text-amber-600 border-amber-100",
  };
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-4 ${colors[color]}`}>
      <div className="w-10 h-10 rounded-lg bg-white/70 flex items-center justify-center shrink-0 shadow-sm">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none">{value}</p>
        <p className="text-xs font-medium opacity-75 mt-0.5">{label}</p>
        {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function QueryCard({
  question,
  fnName,
  children,
}: {
  question: string;
  fnName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Zap className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
          <p className="text-sm font-medium text-slate-800 leading-snug">{question}</p>
        </div>
        <code className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono shrink-0 mt-0.5">
          {fnName}
        </code>
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function AnswerRow({ label, value, chip }: { label: string; value: string; chip?: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-slate-500">{label}</span>
      <div className="flex items-center gap-2">
        {chip && (
          <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">
            {chip}
          </Badge>
        )}
        <span className="font-medium text-slate-800 text-right">{value}</span>
      </div>
    </div>
  );
}

function NoResult({ message }: { message: string }) {
  return <p className="text-sm text-slate-400 italic">{message}</p>;
}

// ─── Main brain page ───────────────────────────────────────────────────────────

export default function BrainPage() {
  const { staff } = useStaff();
  const { rotas } = useRota();
  const { records: timeOffRecords } = useTimeOff();

  const [compiledAt, setCompiledAt] = useState(() => Date.now());
  const today = useMemo(() => new Date("2026-06-25"), []);
  const tomorrow = format(addDays(today, 1), "yyyy-MM-dd");
  const nextThursday = "2026-07-02";

  const brain = useMemo<AiBrainContext>(() => {
    return buildAiBrainContext(
      DEMO_CUSTOMERS,
      DEMO_CUSTOMER_APPOINTMENTS,
      DEMO_CUSTOMER_MESSAGES,
      staff.length > 0 ? staff : DEMO_STAFF,
      DEMO_SERVICES,
      timeOffRecords.length > 0 ? timeOffRecords : DEMO_TIME_OFF,
      rotas,
      today,
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compiledAt]);

  const elapsedSec = Math.round((Date.now() - compiledAt) / 1000);

  // ── Pre-computed query answers ────────────────────────────────────────────
  const jessicaByName     = queryCustomerByName(brain, "Jessica");
  const ninaByName        = queryCustomerByName(brain, "Nina");
  const chloeByName       = queryCustomerByName(brain, "Chloe Roberts");
  const chloeStylists     = chloeByName ? queryCustomerPreferredStylist(brain, chloeByName.id) : null;
  const lapsed8Weeks      = queryLapsedCustomers(brain, 8);
  const patchTestNeeded   = queryCustomersNeedingPatchTest(brain);
  const balayageStaff     = queryStaffForService(brain, "Balayage");
  const cancellationFills = queryBestCancellationFills(brain, tomorrow, "Cut & Blow Dry");
  const jessicaStylist    = jessicaByName ? queryCustomerPreferredStylist(brain, jessicaByName.id) : null;

  const tierColors: Record<string, string> = {
    "Excellent": "bg-emerald-100 text-emerald-700",
    "Good":      "bg-blue-100 text-blue-700",
    "Average":   "bg-amber-100 text-amber-700",
    "At Risk":   "bg-red-100 text-red-700",
  };

  return (
    <PageContainer>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-sm">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">AI Receptionist Brain</h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Intelligence layer · compiled {elapsedSec < 5 ? "just now" : `${elapsedSec}s ago`}
              · {format(today, "d MMMM yyyy")}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 shrink-0"
          onClick={() => setCompiledAt(Date.now())}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Recompile
        </Button>
      </div>

      {/* ── Stats ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <StatCard icon={Users}       label="Customers Profiled"     value={brain.meta.customerCount}             color="blue"   />
        <StatCard icon={UserCog}     label="Staff Tracked"          value={brain.meta.staffCount}                color="purple" />
        <StatCard icon={Scissors}    label="Services Known"         value={brain.meta.serviceCount}              color="green"  />
        <StatCard icon={CalendarDays}label="Appointments Indexed"   value={brain.meta.totalAppointmentsIndexed}  color="amber"  />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Query Console ────────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="w-4 h-4 text-blue-600" />
            <h2 className="font-semibold text-slate-800">Live Query Console</h2>
            <Badge variant="outline" className="text-[10px] h-4 px-1.5">pre-computed</Badge>
          </div>

          {/* Q1: Book Jessica with Sarah next Thursday */}
          <QueryCard
            question="Book Jessica with Sarah next Thursday (2 Jul)"
            fnName="queryCustomerByName + queryCustomerPreferredStylist"
          >
            {jessicaByName ? (
              <div className="space-y-0.5">
                <AnswerRow label="Customer" value={jessicaByName.name} chip={jessicaByName.status.toUpperCase()} />
                <AnswerRow label="Preferred stylist" value={jessicaStylist?.name ?? "—"} />
                <AnswerRow label="Usual service" value={jessicaByName.preferredService ?? "—"} />
                <AnswerRow label="Preferred day" value={jessicaByName.preferredDay ?? "—"} />
                <AnswerRow label="Next Thursday" value={nextThursday} />
                <AnswerRow label="Deposit required" value={jessicaByName.depositRequired ? "Yes" : "No"} />
                {jessicaByName.nextAppointmentDate && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <p className="text-xs text-amber-600 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Already has appointment on {jessicaByName.nextAppointmentDate} for {jessicaByName.nextAppointmentService}
                    </p>
                  </div>
                )}
              </div>
            ) : <NoResult message="Customer not found" />}
          </QueryCard>

          {/* Q2: Move Nina to Friday */}
          <QueryCard
            question="Move Nina to Friday — what do we know?"
            fnName="queryCustomerByName"
          >
            {ninaByName ? (
              <div className="space-y-0.5">
                <AnswerRow label="Customer" value={ninaByName.name} chip={ninaByName.status.toUpperCase()} />
                <AnswerRow label="Preferred day" value={ninaByName.preferredDay ?? "—"} />
                <AnswerRow label="Preferred stylist" value={ninaByName.preferredStylist ?? "—"} />
                <AnswerRow label="Usual service" value={ninaByName.preferredService ?? "—"} />
                {ninaByName.upcomingAppointments.length > 0 ? (
                  <>
                    <AnswerRow
                      label="Current appointment"
                      value={`${ninaByName.upcomingAppointments[0].date} ${ninaByName.upcomingAppointments[0].startTime}`}
                    />
                    <AnswerRow label="Service" value={ninaByName.upcomingAppointments[0].service} />
                    <p className="text-xs text-blue-600 mt-1.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Brain can suggest Friday slots — rota check required before confirming
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 mt-1.5 italic">No upcoming appointment to move</p>
                )}
              </div>
            ) : <NoResult message="Customer not found" />}
          </QueryCard>

          {/* Q3: Who usually cuts Chloe's hair? */}
          <QueryCard
            question="Who usually cuts Chloe Roberts' hair?"
            fnName="queryCustomerPreferredStylist"
          >
            {chloeByName ? (
              <div className="space-y-0.5">
                {chloeStylists ? (
                  <>
                    <AnswerRow label="Preferred stylist" value={chloeStylists.name} />
                    <AnswerRow label="Stylist role" value={chloeStylists.role} />
                    <AnswerRow label="Services they offer" value={chloeStylists.services.join(", ")} />
                  </>
                ) : (
                  <>
                    <AnswerRow label="Preferred stylist" value="No strong preference yet" />
                    <AnswerRow label="Status" value={chloeByName.status} chip="NEW" />
                    <p className="text-xs text-slate-400 mt-1.5 italic">
                      Only {chloeByName.totalVisits} visit(s) — preference will build over time
                    </p>
                  </>
                )}
                {chloeByName.patchTestStatus.toLowerCase().includes("required") && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <p className="text-xs text-red-600 flex items-center gap-1">
                      <Droplets className="w-3 h-3" />
                      Patch test required before any colour service
                    </p>
                  </div>
                )}
              </div>
            ) : <NoResult message="Customer not found" />}
          </QueryCard>

          {/* Q4: Who has not booked in 8 weeks? */}
          <QueryCard
            question="Who has not booked in 8 weeks?"
            fnName="queryLapsedCustomers(brain, 8)"
          >
            {lapsed8Weeks.length > 0 ? (
              <div className="space-y-2">
                {lapsed8Weeks.map(c => (
                  <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.phone} · {c.preferredContact ?? "SMS"}</p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        {c.weeksSinceLastVisit}w ago
                      </span>
                      {c.preferredService && (
                        <p className="text-[10px] text-slate-400 mt-0.5 text-right">Likes {c.preferredService}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                All customers have visited within 8 weeks or have upcoming appointments
              </p>
            )}
          </QueryCard>

          {/* Q5: Who can fill tomorrow's cancellation? */}
          <QueryCard
            question={`Who can fill tomorrow's cancellation? (${tomorrow})`}
            fnName="queryBestCancellationFills"
          >
            {cancellationFills.length > 0 ? (
              <div className="space-y-2">
                {cancellationFills.map(({ customer: c, contactMethod, reason }) => (
                  <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-800">{c.name}</p>
                        {c.status === "vip" && <Star className="w-3 h-3 text-amber-500" />}
                      </div>
                      <p className="text-xs text-slate-500">{reason}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span className="text-xs text-slate-600">{contactMethod}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : <NoResult message="No suitable candidates found" />}
          </QueryCard>

          {/* Q6: Which stylist performs Balayage? */}
          <QueryCard
            question="Which stylist performs Balayage?"
            fnName="queryStaffForService(brain, 'Balayage')"
          >
            {balayageStaff.length > 0 ? (
              <div className="space-y-2">
                {balayageStaff.map(sm => (
                  <div key={sm.id} className="flex items-center gap-3 py-1 border-b border-slate-50 last:border-0">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: sm.colorHex }}
                    >
                      {sm.name[0]}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-800">{sm.name}</p>
                      <p className="text-xs text-slate-500">{sm.role}</p>
                    </div>
                    <Badge variant={sm.availableToday ? "default" : "outline"} className="text-[10px] h-4 px-1.5">
                      {sm.availableToday ? "In today" : "Not today"}
                    </Badge>
                  </div>
                ))}
                <div className="pt-1">
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Balayage requires patch test + deposit. AI cannot auto-book.
                  </p>
                </div>
              </div>
            ) : <NoResult message="No staff found for this service" />}
          </QueryCard>

          {/* Q7: Which customers need patch tests? */}
          <QueryCard
            question="Which customers need patch tests?"
            fnName="queryCustomersNeedingPatchTest"
          >
            {patchTestNeeded.length > 0 ? (
              <div className="space-y-2">
                {patchTestNeeded.map(c => (
                  <div key={c.id} className="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.patchTestStatus}</p>
                    </div>
                    <span className="text-xs font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Droplets className="w-3 h-3" />
                      Required
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                All patch tests are up to date
              </p>
            )}
          </QueryCard>
        </div>

        {/* ── Right panel ──────────────────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Intelligence alerts */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="font-semibold text-slate-800">Intelligence Alerts</h2>
            </div>
            <div className="space-y-3">

              {/* Lapsed */}
              <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Lapsed (&gt;8 wks)</p>
                  <span className="text-sm font-bold text-amber-700">{brain.intelligence.lapsedCustomers.length}</span>
                </div>
                {brain.intelligence.lapsedCustomers.length === 0 ? (
                  <p className="text-xs text-amber-600">None — all customers are active</p>
                ) : (
                  brain.intelligence.lapsedCustomers.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-amber-800">{c.name}</p>
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">{c.weeksSince}w</span>
                    </div>
                  ))
                )}
              </div>

              {/* Patch tests */}
              <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">Patch Tests Due</p>
                  <span className="text-sm font-bold text-red-700">{brain.intelligence.customersNeedingPatchTest.length}</span>
                </div>
                {brain.intelligence.customersNeedingPatchTest.length === 0 ? (
                  <p className="text-xs text-red-600">None outstanding</p>
                ) : (
                  brain.intelligence.customersNeedingPatchTest.map(c => (
                    <div key={c.customerId} className="flex items-start gap-1.5 py-1">
                      <Droplets className="w-3 h-3 text-red-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-red-800">{c.name}</p>
                        <p className="text-[10px] text-red-500">{c.reason}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Cancellation risks */}
              <div className="rounded-xl border border-orange-100 bg-orange-50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-orange-700 uppercase tracking-wide">Cancellation Risks</p>
                  <span className="text-sm font-bold text-orange-700">{brain.intelligence.cancellationRisks.length}</span>
                </div>
                {brain.intelligence.cancellationRisks.length === 0 ? (
                  <p className="text-xs text-orange-600">No flags</p>
                ) : (
                  brain.intelligence.cancellationRisks.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-orange-800">{c.name}</p>
                      <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">{c.cancelRate}%</span>
                    </div>
                  ))
                )}
              </div>

              {/* No-show risks */}
              <div className="rounded-xl border border-purple-100 bg-purple-50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide">No-Show Risks</p>
                  <span className="text-sm font-bold text-purple-700">{brain.intelligence.noShowRisks.length}</span>
                </div>
                {brain.intelligence.noShowRisks.length === 0 ? (
                  <p className="text-xs text-purple-600">No flags</p>
                ) : (
                  brain.intelligence.noShowRisks.map(c => (
                    <div key={c.customerId} className="flex items-center justify-between py-1">
                      <p className="text-xs font-medium text-purple-800">{c.name}</p>
                      <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-medium">{c.noShowRate}%</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Staff capability matrix */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Scissors className="w-4 h-4 text-slate-500" />
              <h2 className="font-semibold text-slate-800">Service Matrix</h2>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {brain.intelligence.staffCapabilityMatrix.map((row, i) => (
                <div
                  key={row.service}
                  className={`flex items-start gap-3 px-3 py-2.5 ${i > 0 ? "border-t border-slate-100" : ""}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-700 truncate">{row.service}</p>
                  </div>
                  <div className="flex gap-1 flex-wrap justify-end">
                    {row.staff.map(name => {
                      const sm = brain.staff.find(s => s.name === name);
                      return (
                        <span
                          key={name}
                          className="inline-flex items-center text-[10px] font-semibold text-white px-1.5 py-0.5 rounded-full"
                          style={{ backgroundColor: sm?.colorHex ?? "#94a3b8" }}
                        >
                          {name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Customer profiles summary */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-slate-500" />
              <h2 className="font-semibold text-slate-800">Customer Intelligence</h2>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {brain.customers.map((c, i) => (
                <div
                  key={c.id}
                  className={`px-3 py-2.5 ${i > 0 ? "border-t border-slate-100" : ""}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-slate-800">{c.name}</p>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${tierColors[c.healthTier] ?? "bg-slate-100 text-slate-600"}`}>
                      {c.healthTier}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {c.preferredStylist && (
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <ChevronRight className="w-3 h-3" />
                        Prefers {c.preferredStylist}
                        {c.preferredService && ` · ${c.preferredService}`}
                      </p>
                    )}
                    {c.weeksSinceLastVisit !== null && (
                      <p className={`text-[11px] flex items-center gap-1 ${c.weeksSinceLastVisit >= 8 ? "text-amber-600" : "text-slate-500"}`}>
                        <Clock className="w-3 h-3" />
                        Last visit {c.weeksSinceLastVisit === 0 ? "this week" : `${c.weeksSinceLastVisit}w ago`}
                        {c.nextAppointmentDate && ` · Next ${c.nextAppointmentDate}`}
                      </p>
                    )}
                    {c.patchTestStatus.toLowerCase().includes("required") && (
                      <p className="text-[11px] text-red-500 flex items-center gap-1">
                        <Droplets className="w-3 h-3" />
                        Patch test required
                      </p>
                    )}
                    {c.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {c.tags.slice(0, 3).map(tag => (
                          <span key={tag} className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Business rules ──────────────────────────────────────────────────── */}
      <div className="mt-8">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-4 h-4 text-slate-500" />
          <h2 className="font-semibold text-slate-800">Business Rules the AI Follows</h2>
          <Badge variant="outline" className="text-[10px] h-4 px-1.5">{brain.rules.length} rules</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {brain.rules.map(rule => {
            const catColors: Record<string, string> = {
              "booking":          "bg-blue-50   text-blue-700   border-blue-100",
              "health-and-safety":"bg-red-50    text-red-700    border-red-100",
              "financial":        "bg-green-50  text-green-700  border-green-100",
              "operational":      "bg-purple-50 text-purple-700 border-purple-100",
              "ai-behaviour":     "bg-slate-50  text-slate-700  border-slate-200",
            };
            const enforcedColors: Record<string, string> = {
              system: "bg-slate-800 text-white",
              staff:  "bg-blue-600 text-white",
              ai:     "bg-indigo-600 text-white",
            };
            return (
              <div key={rule.id} className={`rounded-xl border p-4 ${catColors[rule.category]}`}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-sm font-semibold leading-snug">{rule.rule}</p>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${enforcedColors[rule.enforcedBy]}`}>
                    {rule.enforcedBy}
                  </span>
                </div>
                <p className="text-xs opacity-70 leading-relaxed">{rule.rationale}</p>
              </div>
            );
          })}
        </div>
      </div>
    </PageContainer>
  );
}
