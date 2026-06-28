import { useState } from "react";
import { Sparkles, RefreshCw, Zap, Clock, ChevronRight, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/page-container";
import {
  PRIORITY_CONFIG, TYPE_CONFIG,
  type OpportunityPriority, type Opportunity,
} from "@/data/opportunities";

// ─── Filter tabs ──────────────────────────────────────────────────────────────

const FILTERS: { key: OpportunityPriority | "all"; label: string }[] = [
  { key: "all",    label: "All" },
  { key: "high",   label: "High Priority" },
  { key: "medium", label: "Medium" },
  { key: "low",    label: "Low" },
];

// ─── Opportunity card ─────────────────────────────────────────────────────────

function OpportunityCard({ opp }: { opp: Opportunity }) {
  const priority = PRIORITY_CONFIG[opp.priority];
  const type     = TYPE_CONFIG[opp.type];
  const TypeIcon = type.icon;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      <div className="flex">
        {/* Priority accent bar */}
        <div className={`w-1 shrink-0 ${priority.bar}`} />

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className={`flex flex-wrap items-center gap-2 px-4 py-3 border-b border-border ${priority.headerBg}`}>
            {/* Type badge */}
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${type.classes}`}>
              <TypeIcon className="h-3 w-3" />
              {type.label}
            </span>

            {/* Priority pill */}
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${priority.pill}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
              {priority.label}
            </span>

            {/* Time context */}
            <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              {opp.timeContext}
            </span>
          </div>

          <div className="px-4 py-4 space-y-4">
            {/* Customer row */}
            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: opp.avatarColor }}
              >
                {opp.customerInitials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground leading-tight">{opp.customerName}</p>
                <p className="text-sm text-muted-foreground mt-0.5 leading-snug">{opp.reason}</p>
              </div>
            </div>

            {/* Suggested action */}
            <div className="bg-muted/40 rounded-lg px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Suggested Action
              </p>
              <p className="text-xs text-foreground leading-relaxed">{opp.suggestedAction}</p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" className="h-8 text-xs">
                {opp.actionLabel}
                <ChevronRight className="h-3 w-3 ml-1" />
              </Button>

              {opp.secondaryActionLabel && (
                <Button size="sm" variant="outline" className="h-8 text-xs">
                  {opp.secondaryActionLabel}
                </Button>
              )}

              {/* AI Automate — future automation hook */}
              <div className="ml-auto">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled
                  className="h-8 text-xs gap-1.5 opacity-50 cursor-not-allowed"
                  title="AI automation coming soon"
                >
                  <Sparkles className="h-3 w-3" />
                  Automate
                  <span className="ml-1 text-[9px] font-semibold bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground uppercase tracking-wide">
                    Soon
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

// Opportunities start empty — they are generated as customers and activity accumulate.
const OPPORTUNITIES: Opportunity[] = [];

export default function OpportunitiesPage() {
  const [activeFilter, setActiveFilter] = useState<OpportunityPriority | "all">("all");

  const filtered = activeFilter === "all"
    ? OPPORTUNITIES
    : OPPORTUNITIES.filter(o => o.priority === activeFilter);

  const counts = {
    all:    OPPORTUNITIES.length,
    high:   OPPORTUNITIES.filter(o => o.priority === "high").length,
    medium: OPPORTUNITIES.filter(o => o.priority === "medium").length,
    low:    OPPORTUNITIES.filter(o => o.priority === "low").length,
  };

  const highCount = counts.high;

  return (
    <PageContainer>
      {/* Page header */}
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight">AI Opportunities</h1>
            {highCount > 0 && (
              <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                {highCount} urgent
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-muted-foreground/30" />
            </span>
            <span>No opportunities yet — they appear as your customer activity grows</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-muted border border-border text-muted-foreground">
            <Zap className="h-3.5 w-3.5" />
            <span className="font-medium">AI Automation</span>
            <span className="text-[10px] bg-background border border-border px-1.5 py-0.5 rounded-full uppercase tracking-wide font-semibold">
              Coming Soon
            </span>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 p-1 bg-muted rounded-lg w-fit mb-6">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setActiveFilter(f.key)}
            className={`
              flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
              ${activeFilter === f.key
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"}
            `}
          >
            {f.label}
            <span className={`
              text-[10px] font-semibold min-w-[18px] text-center px-1 py-0.5 rounded-full
              ${activeFilter === f.key
                ? f.key === "high"   ? "bg-red-100 text-red-700"
                : f.key === "medium" ? "bg-amber-100 text-amber-700"
                : f.key === "low"    ? "bg-blue-100 text-blue-700"
                :                      "bg-muted text-muted-foreground"
                : "bg-background text-muted-foreground"}
            `}>
              {counts[f.key]}
            </span>
          </button>
        ))}
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Lightbulb className="h-7 w-7 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No opportunities yet</h3>
          <p className="text-muted-foreground max-w-sm">
            As your AI receptionist handles messages and customers book appointments, it will surface re-booking opportunities, lapsed clients, and revenue alerts here.
          </p>
        </div>
      ) : (
        <div className="space-y-3 pb-8">
          {filtered.map(opp => (
            <OpportunityCard key={opp.id} opp={opp} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
