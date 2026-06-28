import { useState } from "react";
import { useLocation } from "wouter";
import { Bot, Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/auth-context";

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ characters",   ok: password.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Number",           ok: /[0-9]/.test(password) },
  ];
  if (!password) return null;
  return (
    <div className="flex gap-3 mt-2">
      {checks.map(c => (
        <span
          key={c.label}
          className={`flex items-center gap-1 text-[11px] font-medium transition-colors ${
            c.ok ? "text-emerald-400" : "text-slate-500"
          }`}
        >
          <CheckCircle2 className={`w-3 h-3 ${c.ok ? "text-emerald-400" : "text-slate-600"}`} />
          {c.label}
        </span>
      ))}
    </div>
  );
}

export default function SignupPage() {
  const [, navigate] = useLocation();
  const { signup }   = useAuth();

  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);
    const result = await signup(name.trim(), email.trim(), password);
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? "Sign-up failed. Please try again.");
      return;
    }

    // If Supabase email confirmation is enabled, the user won't be signed in
    // yet. Show a "check your email" state instead of redirecting.
    // If confirmation is disabled (recommended for development), the
    // onAuthStateChange fires and Router redirects to /onboarding automatically.
    setEmailSent(true);
  }

  // ── Email confirmation pending ─────────────────────────────────────────────
  if (emailSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center px-4">
        <div className="relative w-full max-w-md text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-900/50 mb-6">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">Check your email</h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-6">
            We've sent a confirmation link to <span className="text-white font-medium">{email}</span>.
            Click the link to activate your account and start onboarding.
          </p>
          <button
            onClick={() => navigate("/login")}
            className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  // ── Sign-up form ───────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-transparent to-transparent" />

      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-900/50 mb-4">
            <Bot className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Create your account</h1>
          <p className="text-slate-400 text-sm mt-1">Start building your AI workforce today</p>
        </div>

        {/* Card */}
        <div className="bg-slate-900/80 border border-slate-700/60 rounded-2xl shadow-2xl backdrop-blur-sm p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm font-medium">Full name</Label>
              <Input
                type="text"
                autoComplete="name"
                placeholder="Jane Smith"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm font-medium">Email address</Label>
              <Input
                type="email"
                autoComplete="email"
                placeholder="you@yoursalon.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm font-medium">Password</Label>
              <div className="relative">
                <Input
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Choose a strong password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrength password={password} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-slate-300 text-sm font-medium">Confirm password</Label>
              <Input
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
                className={`bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 focus:border-indigo-500 h-11 ${
                  confirm && confirm !== password ? "border-red-500/70" : ""
                }`}
              />
              {confirm && confirm !== password && (
                <p className="text-xs text-red-400 mt-1">Passwords don't match</p>
              )}
            </div>

            {error && (
              <div className="rounded-lg bg-red-900/30 border border-red-700/50 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Creating account…
                </span>
              ) : (
                "Create account"
              )}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-700/60 text-center">
            <p className="text-slate-400 text-sm">
              Already have an account?{" "}
              <button
                onClick={() => navigate("/login")}
                className="text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
              >
                Sign in
              </button>
            </p>
          </div>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          AI Workforce Platform · All rights reserved
        </p>
      </div>
    </div>
  );
}
