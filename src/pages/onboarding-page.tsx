import { useState } from "react";
import { useLocation } from "wouter";
import {
  Bot, Building2, Users, Layers, Sparkles, CheckCircle2,
  ChevronRight, ChevronLeft, Loader2, Star, Zap, Crown,
  Smile, Briefcase, Gem, Coffee,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useAuth, buildDefaultWorkspace, buildReceptionistEmployee } from "@/contexts/auth-context";
import type { BusinessSize, PlanLevel, BusinessType } from "@/data/workspace";
import {
  BUSINESS_SIZE_LABELS, PLAN_LEVEL_LABELS, PLAN_DESCRIPTIONS, BUSINESS_TYPE_LABELS,
} from "@/data/workspace";

// ─── Step tracker ─────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: "Welcome"       },
  { id: 2, label: "Business"      },
  { id: 3, label: "Size"          },
  { id: 4, label: "Plan"          },
  { id: 5, label: "AI Employee"   },
  { id: 6, label: "Done"          },
];

function StepDots({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {STEPS.map(s => (
        <div
          key={s.id}
          className={`h-1.5 rounded-full transition-all duration-300 ${
            s.id === current
              ? "w-8 bg-indigo-500"
              : s.id < current
              ? "w-4 bg-indigo-700"
              : "w-4 bg-slate-700"
          }`}
        />
      ))}
    </div>
  );
}

// ─── Business size options ────────────────────────────────────────────────────

const SIZE_OPTIONS: { value: BusinessSize; heading: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "solo",       heading: "I work on my own",         sub: "Just me, managing my own clients",           icon: Smile     },
  { value: "team",       heading: "I have 2–5 staff",         sub: "A small team working together",              icon: Users     },
  { value: "studio",     heading: "I have 6–15 staff",        sub: "A growing studio with multiple stylists",    icon: Briefcase },
  { value: "multi_site", heading: "I have multiple locations", sub: "More than one site to manage",              icon: Building2 },
];

// ─── Plan options ─────────────────────────────────────────────────────────────

const PLAN_ICONS: Record<PlanLevel, React.ComponentType<{ className?: string }>> = {
  lite: Star,
  pro:  Zap,
  max:  Crown,
};

const PLAN_COLORS: Record<PlanLevel, { border: string; badge: string; glow: string }> = {
  lite: { border: "border-slate-600 hover:border-indigo-500", badge: "bg-slate-700 text-slate-300",    glow: "" },
  pro:  { border: "border-indigo-500",                        badge: "bg-indigo-900 text-indigo-300",  glow: "shadow-indigo-900/40 shadow-lg" },
  max:  { border: "border-violet-500 hover:border-violet-400", badge: "bg-violet-900 text-violet-300", glow: "" },
};

// ─── Tone options ─────────────────────────────────────────────────────────────

const TONE_OPTIONS = [
  { value: "friendly",     label: "Friendly",     desc: "Warm, approachable, easy-going"       },
  { value: "professional", label: "Professional", desc: "Polished, precise, business-focused"   },
  { value: "luxury",       label: "Luxury",       desc: "Elevated, sophisticated, premium feel" },
  { value: "relaxed",      label: "Relaxed",      desc: "Casual, conversational, laid-back"     },
];

// ─── Main component ───────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const [, navigate]         = useLocation();
  const { user, saveWorkspace } = useAuth();

  const [step, setStep] = useState(1);

  // Step 2 — Business basics
  const [bizName,    setBizName]    = useState("");
  const [bizType,    setBizType]    = useState<BusinessType | string>("hair_salon");
  const [website,    setWebsite]    = useState("");
  const [phone,      setPhone]      = useState("");
  const [bizEmail,   setBizEmail]   = useState(user?.email ?? "");
  const [address,    setAddress]    = useState("");

  // Step 3 — Size
  const [bizSize, setBizSize] = useState<BusinessSize | "">("");

  // Step 4 — Plan
  const [planLevel, setPlanLevel] = useState<PlanLevel | "">("");

  // Step 5 — AI employee
  const [aiName,     setAiName]     = useState("Milo");
  const [aiTone,     setAiTone]     = useState("friendly");
  const [aiGreeting, setAiGreeting] = useState(
    "Hi there! I'm Milo, your AI Receptionist. How can I help you today? 😊",
  );

  const [finishing, setFinishing] = useState(false);

  function next() { setStep(s => Math.min(s + 1, 6)); }
  function back() { setStep(s => Math.max(s - 1, 1)); }

  async function finish() {
    if (!user || !bizSize || !planLevel) return;
    setFinishing(true);
    await new Promise(r => setTimeout(r, 1200));

    const receptionist = buildReceptionistEmployee(aiName, aiTone, aiGreeting);
    const ws = buildDefaultWorkspace(user, {
      businessName: bizName,
      businessType: bizType,
      businessSize: bizSize,
      website,
      phone,
      address,
      plan: {
        businessSize: bizSize,
        level: planLevel,
        planKey: `${bizSize}_${planLevel}`,
      },
      aiEmployees: [receptionist],
      onboardingComplete: true,
    });
    saveWorkspace(ws);
    setFinishing(false);
    navigate("/dashboard");
  }

  const canNextStep2 = bizName.trim().length > 0;
  const canNextStep3 = bizSize !== "";
  const canNextStep4 = planLevel !== "";
  const canNextStep5 = aiName.trim().length > 0 && aiGreeting.trim().length > 0;

  // ── Step renders ──────────────────────────────────────────────────────────

  function renderStep1() {
    return (
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-xl shadow-indigo-900/60 mb-6 animate-bounce-slow">
          <Bot className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">
          Let's build your first<br />AI employee.
        </h2>
        <p className="text-slate-400 text-base leading-relaxed mb-8 max-w-sm mx-auto">
          We'll learn about your business, your team and how customers should be handled — then your AI Receptionist will be ready to work.
        </p>
        <div className="grid grid-cols-3 gap-4 mb-8 text-center">
          {[
            { icon: Building2, label: "Business setup",   sub: "2 minutes" },
            { icon: Layers,    label: "Choose your plan", sub: "1 minute"  },
            { icon: Sparkles,  label: "Meet your AI",     sub: "1 minute"  },
          ].map(item => (
            <div key={item.label} className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-4">
              <item.icon className="w-5 h-5 text-indigo-400 mx-auto mb-2" />
              <p className="text-white text-xs font-semibold">{item.label}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{item.sub}</p>
            </div>
          ))}
        </div>
        <Button
          onClick={next}
          size="lg"
          className="px-8 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-base h-12"
        >
          Get Started <ChevronRight className="w-5 h-5 ml-1" />
        </Button>
      </div>
    );
  }

  function renderStep2() {
    return (
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-900/60 border border-indigo-700/50 flex items-center justify-center">
            <Building2 className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Step 1 of 4</p>
        </div>
        <h2 className="text-2xl font-bold text-white mb-1">Teach your AI about your business.</h2>
        <p className="text-slate-400 text-sm mb-6">This is how your AI will introduce itself and understand your context.</p>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label className="text-slate-300 text-sm">Business name <span className="text-red-400">*</span></Label>
              <Input
                placeholder="e.g. The Style Studio"
                value={bizName}
                onChange={e => setBizName(e.target.value)}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="text-slate-300 text-sm">Business type</Label>
              <Select value={bizType} onValueChange={v => setBizType(v as BusinessType)}>
                <SelectTrigger className="bg-slate-800 border-slate-600 text-white h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(BUSINESS_TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm">Phone number</Label>
              <Input
                type="tel"
                placeholder="07700 000000"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm">Business email</Label>
              <Input
                type="email"
                placeholder="hello@salon.com"
                value={bizEmail}
                onChange={e => setBizEmail(e.target.value)}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="text-slate-300 text-sm">Website</Label>
              <Input
                type="url"
                placeholder="https://yoursalon.com"
                value={website}
                onChange={e => setWebsite(e.target.value)}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label className="text-slate-300 text-sm">Address</Label>
              <Input
                placeholder="123 High Street, London"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mt-8">
          <Button variant="ghost" onClick={back} className="text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={next}
            disabled={!canNextStep2}
            className="px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Continue <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  function renderStep3() {
    return (
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-900/60 border border-indigo-700/50 flex items-center justify-center">
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Step 2 of 4</p>
        </div>
        <h2 className="text-2xl font-bold text-white mb-1">How do you currently work?</h2>
        <p className="text-slate-400 text-sm mb-6">This helps us configure the right tools and AI behaviour for your setup.</p>

        <div className="space-y-3">
          {SIZE_OPTIONS.map(opt => {
            const Icon = opt.icon;
            const selected = bizSize === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setBizSize(opt.value)}
                className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left transition-all ${
                  selected
                    ? "border-indigo-500 bg-indigo-900/30 shadow-md shadow-indigo-900/30"
                    : "border-slate-700 bg-slate-800/40 hover:border-slate-500 hover:bg-slate-800/70"
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  selected ? "bg-indigo-600" : "bg-slate-700"
                }`}>
                  <Icon className={`w-5 h-5 ${selected ? "text-white" : "text-slate-400"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-sm ${selected ? "text-white" : "text-slate-200"}`}>{opt.heading}</p>
                  <p className="text-slate-400 text-xs mt-0.5">{opt.sub}</p>
                </div>
                {selected && (
                  <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0" />
                )}
                {!selected && (
                  <div className="w-5 h-5 rounded-full border-2 border-slate-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {bizSize && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-indigo-900/20 border border-indigo-700/40 text-sm text-indigo-300">
            <span className="font-semibold">{BUSINESS_SIZE_LABELS[bizSize as BusinessSize]}</span> workspace selected.
            Your AI will be configured for a {BUSINESS_SIZE_LABELS[bizSize as BusinessSize].toLowerCase()} business.
          </div>
        )}

        <div className="flex items-center justify-between mt-8">
          <Button variant="ghost" onClick={back} className="text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={next}
            disabled={!canNextStep3}
            className="px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Continue <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  function renderStep4() {
    const levels: PlanLevel[] = ["lite", "pro", "max"];
    return (
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-900/60 border border-indigo-700/50 flex items-center justify-center">
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Step 3 of 4</p>
        </div>
        <h2 className="text-2xl font-bold text-white mb-1">Choose your plan.</h2>
        <p className="text-slate-400 text-sm mb-1">
          Plans for your{" "}
          <span className="text-indigo-300 font-semibold">
            {bizSize ? BUSINESS_SIZE_LABELS[bizSize as BusinessSize] : ""}
          </span>{" "}
          workspace.
        </p>
        <div className="mb-5 px-3 py-2 rounded-lg bg-amber-900/20 border border-amber-700/40 inline-flex items-center gap-2">
          <span className="text-amber-400 text-[11px] font-semibold">💳 Payment will be added later. Select your plan to configure the workspace.</span>
        </div>

        <div className="space-y-3">
          {levels.map(level => {
            const Icon    = PLAN_ICONS[level];
            const colors  = PLAN_COLORS[level];
            const info    = PLAN_DESCRIPTIONS[level];
            const isSelected = planLevel === level;
            const isPro   = level === "pro";
            return (
              <button
                key={level}
                onClick={() => setPlanLevel(level)}
                className={`w-full flex items-start gap-4 p-4 rounded-xl border text-left transition-all ${
                  isSelected
                    ? `border-indigo-500 bg-indigo-900/30 ${colors.glow}`
                    : colors.border + " bg-slate-800/40 hover:bg-slate-800/70"
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isSelected ? "bg-indigo-600" : "bg-slate-700"
                }`}>
                  <Icon className={`w-5 h-5 ${isSelected ? "text-white" : "text-slate-300"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className={`font-bold text-sm ${isSelected ? "text-white" : "text-slate-200"}`}>
                      {bizSize ? BUSINESS_SIZE_LABELS[bizSize as BusinessSize] : ""} {PLAN_LEVEL_LABELS[level]}
                    </p>
                    {isPro && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-700 text-indigo-200">
                        POPULAR
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs mb-2">{info.tagline}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {info.highlights.map(h => (
                      <span key={h} className="inline-flex items-center gap-1 text-[10px] text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" /> {h}
                      </span>
                    ))}
                  </div>
                </div>
                {isSelected
                  ? <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  : <div className="w-5 h-5 rounded-full border-2 border-slate-600 shrink-0 mt-0.5" />
                }
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between mt-8">
          <Button variant="ghost" onClick={back} className="text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={next}
            disabled={!canNextStep4}
            className="px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Continue <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  function renderStep5() {
    return (
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-900/60 border border-indigo-700/50 flex items-center justify-center">
            <Bot className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Step 4 of 4</p>
        </div>
        <h2 className="text-2xl font-bold text-white mb-1">Meet your first AI employee.</h2>
        <p className="text-slate-400 text-sm mb-6">Customise how your AI Receptionist introduces itself and talks to customers.</p>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-slate-300 text-sm font-medium">AI employee name</Label>
            <Input
              placeholder="e.g. Milo"
              value={aiName}
              onChange={e => setAiName(e.target.value)}
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
            />
            <p className="text-xs text-slate-500">This is the name customers will see when they chat with your AI Receptionist.</p>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300 text-sm font-medium">Tone of voice</Label>
            <div className="grid grid-cols-2 gap-2">
              {TONE_OPTIONS.map(t => (
                <button
                  key={t.value}
                  onClick={() => setAiTone(t.value)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    aiTone === t.value
                      ? "border-indigo-500 bg-indigo-900/30"
                      : "border-slate-700 bg-slate-800/40 hover:border-slate-500"
                  }`}
                >
                  <p className={`text-sm font-semibold ${aiTone === t.value ? "text-white" : "text-slate-300"}`}>{t.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-slate-300 text-sm font-medium">Opening greeting</Label>
            <Textarea
              placeholder="Hi! I'm your AI Receptionist. How can I help you today?"
              value={aiGreeting}
              onChange={e => setAiGreeting(e.target.value)}
              rows={3}
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 resize-none text-sm"
            />
          </div>

          {/* Live preview */}
          {aiName && aiGreeting && (
            <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-4">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Live Preview</p>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-indigo-300 mb-1">{aiName} · AI Receptionist</p>
                  <div className="bg-slate-700/60 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-200 leading-relaxed">
                    {aiGreeting}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-8">
          <Button variant="ghost" onClick={back} className="text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={next}
            disabled={!canNextStep5}
            className="px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Review summary <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  function renderStep6() {
    return (
      <div>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-600 shadow-lg shadow-emerald-900/50 mb-4">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-1">Your AI Receptionist is ready.</h2>
          <p className="text-slate-400 text-sm">Here's a summary of your workspace before you enter.</p>
        </div>

        <div className="rounded-2xl bg-slate-800/50 border border-slate-700/60 overflow-hidden mb-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-900/60 to-violet-900/40 border-b border-slate-700/60 px-5 py-4">
            <p className="text-white font-bold text-lg">{bizName || "Your Business"}</p>
            <p className="text-slate-400 text-sm">{BUSINESS_TYPE_LABELS[bizType] ?? bizType}</p>
          </div>

          {/* Summary rows */}
          <div className="divide-y divide-slate-700/40">
            {[
              { label: "Business size", value: bizSize ? BUSINESS_SIZE_LABELS[bizSize as BusinessSize] : "—" },
              { label: "Plan",          value: bizSize && planLevel ? `${BUSINESS_SIZE_LABELS[bizSize as BusinessSize]} ${PLAN_LEVEL_LABELS[planLevel as PlanLevel]}` : "—" },
              { label: "AI Receptionist", value: aiName || "—" },
              { label: "Tone",          value: TONE_OPTIONS.find(t => t.value === aiTone)?.label ?? "—" },
            ].map(row => (
              <div key={row.label} className="flex items-center justify-between px-5 py-3">
                <span className="text-slate-400 text-sm">{row.label}</span>
                <span className="text-white text-sm font-semibold">{row.value}</span>
              </div>
            ))}
          </div>

          {/* AI employee preview */}
          <div className="px-5 py-4 bg-indigo-900/20 border-t border-indigo-700/30">
            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-3">AI Workforce — Active Employees</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white text-sm font-bold">{aiName || "AI Receptionist"}</p>
                <p className="text-indigo-300 text-xs">Receptionist · Active</p>
              </div>
              <div className="ml-auto">
                <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-900/40 text-emerald-400 border border-emerald-700/40">
                  ● Online
                </span>
              </div>
            </div>
          </div>

          {/* Future employees */}
          <div className="px-5 py-4 border-t border-slate-700/40">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Coming Soon</p>
            <div className="flex gap-2 flex-wrap">
              {["Marketing Assistant", "Review Manager", "Finance Assistant", "Business Analyst"].map(name => (
                <span key={name} className="text-[10px] text-slate-500 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full">
                  🔒 {name}
                </span>
              ))}
            </div>
          </div>
        </div>

        <Button
          onClick={finish}
          disabled={finishing}
          className="w-full h-12 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-base shadow-lg shadow-indigo-900/40"
        >
          {finishing ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Setting up your workspace…
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" /> Enter your workspace
            </span>
          )}
        </Button>

        <button
          onClick={back}
          className="w-full mt-3 text-sm text-slate-500 hover:text-slate-300 transition-colors"
        >
          ← Go back and make changes
        </button>
      </div>
    );
  }

  const stepRenderers = [
    renderStep1,
    renderStep2,
    renderStep3,
    renderStep4,
    renderStep5,
    renderStep6,
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-start justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-transparent to-transparent" />

      <div className="relative w-full max-w-lg">
        {/* Brand bar */}
        <div className="flex items-center gap-2 mb-8">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-bold text-sm">AI Workforce</span>
          <div className="ml-auto text-slate-500 text-xs">Step {step} of {STEPS.length}</div>
        </div>

        <StepDots current={step} />

        {/* Card */}
        <div className="bg-slate-900/80 border border-slate-700/60 rounded-2xl shadow-2xl backdrop-blur-sm p-8">
          {stepRenderers[step - 1]?.()}
        </div>
      </div>
    </div>
  );
}
