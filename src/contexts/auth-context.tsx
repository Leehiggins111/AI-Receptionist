import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Workspace } from "@/data/workspace";
import { LS_WORKSPACE } from "@/data/workspace";

// ─── Workspace helpers ────────────────────────────────────────────────────────
// Workspace is still in localStorage for this phase.
// Each account gets its own key so multiple users don't collide.

function workspaceKey(userId: string): string {
  return `${LS_WORKSPACE}-${userId}`;
}

function loadWorkspace(userId: string): Workspace | null {
  try {
    const raw = localStorage.getItem(workspaceKey(userId));
    return raw ? (JSON.parse(raw) as Workspace) : null;
  } catch {
    return null;
  }
}

function persistWorkspace(userId: string, ws: Workspace): void {
  localStorage.setItem(workspaceKey(userId), JSON.stringify(ws));
}

// ─── Context shape ────────────────────────────────────────────────────────────

interface AuthContextValue {
  /** Supabase User object — null when not signed in */
  user: User | null;
  /** Active Supabase session — null when not signed in */
  session: Session | null;
  /** Workspace config — null until onboarding is complete */
  workspace: Workspace | null;
  /** True while the initial auth state is being determined */
  loading: boolean;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  /**
   * Sign in with email + password.
   * Returns { ok: true } on success, { ok: false, error } on failure.
   */
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  /**
   * Create a new account and sign in.
   * `name` is stored in Supabase user_metadata.
   */
  signup: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  /** Sign out and clear local workspace state */
  logout: () => Promise<void>;
  /** Persist workspace to localStorage (called from onboarding and settings) */
  saveWorkspace: (ws: Workspace) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user,      setUser]      = useState<User | null>(null);
  const [session,   setSession]   = useState<Session | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading,   setLoading]   = useState(true);

  // ── Hydrate auth state on mount ────────────────────────────────────────────
  useEffect(() => {
    // getSession() is the correct way to get the current session without
    // triggering a network request if one is cached.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setWorkspace(loadWorkspace(session.user.id));
      }
      setLoading(false);
    });

    // Subscribe to auth state changes (sign in, sign out, token refresh, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          setWorkspace(loadWorkspace(session.user.id));
        } else {
          setWorkspace(null);
        }
        // loading is set to false after the first getSession() call above.
        // Don't reset it here — avoids a flash on token refresh.
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // ── Login ──────────────────────────────────────────────────────────────────

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        // Supabase returns generic messages — map common ones to friendlier copy
        const msg =
          error.message.includes("Invalid login")
            ? "Email or password is incorrect."
            : error.message.includes("Email not confirmed")
            ? "Please confirm your email before signing in."
            : error.message;
        return { ok: false, error: msg };
      }
      return { ok: true };
      // onAuthStateChange fires after this and updates user/session/workspace.
    },
    []
  );

  // ── Signup ─────────────────────────────────────────────────────────────────

  const signup = useCallback(
    async (name: string, email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // Store the user's display name in Supabase user_metadata
          data: { full_name: name },
        },
      });
      if (error) {
        const msg =
          error.message.includes("already registered")
            ? "An account with that email already exists."
            : error.message;
        return { ok: false, error: msg };
      }
      // Note: if email confirmation is enabled in Supabase, the user won't be
      // signed in immediately — they'll need to confirm their email first.
      // For development, disable email confirmation in Supabase Auth settings.
      return { ok: true };
    },
    []
  );

  // ── Logout ─────────────────────────────────────────────────────────────────

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    // onAuthStateChange fires and clears user/session/workspace
  }, []);

  // ── Save workspace ─────────────────────────────────────────────────────────

  const saveWorkspace = useCallback(
    (ws: Workspace) => {
      if (!user) return;
      persistWorkspace(user.id, ws);
      setWorkspace(ws);
    },
    [user]
  );

  // ── Derived state ──────────────────────────────────────────────────────────

  const isAuthenticated = user !== null;
  const isOnboarded     = workspace?.onboardingComplete === true;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        workspace,
        loading,
        isAuthenticated,
        isOnboarded,
        login,
        signup,
        logout,
        saveWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

// ─── Workspace factories ──────────────────────────────────────────────────────
// These are used by the onboarding flow and are kept here for co-location.

export function buildDefaultWorkspace(
  user: User,
  overrides: Partial<Workspace> = {}
): Workspace {
  return {
    id:                `ws-${user.id}`,
    ownerName:         user.user_metadata?.full_name ?? user.email ?? "Owner",
    ownerEmail:        user.email ?? "",
    businessName:      "",
    businessType:      "hair_salon",
    businessSize:      "solo",
    plan:              { businessSize: "solo", level: "lite", planKey: "solo_lite" },
    aiEmployees:       [],
    onboardingComplete: false,
    createdAt:         new Date().toISOString(),
    ...overrides,
  };
}

export function buildReceptionistEmployee(
  name: string,
  tone: string,
  greeting: string
) {
  return {
    id:       `ai-${Date.now()}`,
    name,
    role:     "receptionist" as const,
    tone,
    greeting,
    enabled:  true,
    status:   "active" as const,
  };
}
