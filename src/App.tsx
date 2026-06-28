import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import LoginPage from "@/pages/login-page";
import SignupPage from "@/pages/signup-page";
import OnboardingPage from "@/pages/onboarding-page";
import Dashboard from "@/pages/dashboard";
import BusinessProfile from "@/pages/business-profile";
import ServicesPage from "@/pages/services";
import StaffPage from "@/pages/staff-page";
import RotaPage from "@/pages/rota-page";
import EmptyPage from "@/pages/empty-page";
import CalendarPage from "@/pages/calendar-page";
import CustomersPage from "@/pages/customers-page";
import OpportunitiesPage from "@/pages/opportunities-page";
import BrainPage from "@/pages/brain-page";
import MessagesPage from "@/pages/messages-page";
import { SidebarLayout } from "@/components/layout/sidebar-layout";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import { StaffProvider } from "@/contexts/staff-context";
import { RotaProvider } from "@/contexts/rota-context";
import { TimeOffProvider } from "@/contexts/time-off-context";
import { NotificationsProvider } from "@/contexts/notifications-context";

const queryClient = new QueryClient();

// ─── Loading screen ───────────────────────────────────────────────────────────

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 animate-pulse" />
        <p className="text-slate-500 text-sm">Loading…</p>
      </div>
    </div>
  );
}

// ─── Authenticated app ────────────────────────────────────────────────────────
// Data providers live HERE so they only mount for authenticated users.
// Each provider reads from localStorage keyed to the Supabase user ID,
// so different accounts never share data.

function AuthenticatedApp() {
  return (
    <StaffProvider>
    <RotaProvider>
    <TimeOffProvider>
    <NotificationsProvider>
      <SidebarLayout>
        <Switch>
          <Route path="/dashboard"        component={Dashboard} />
          <Route path="/business-profile" component={BusinessProfile} />
          <Route path="/services"         component={ServicesPage} />
          <Route path="/staff"            component={StaffPage} />
          <Route path="/rota"             component={RotaPage} />
          <Route path="/calendar"         component={CalendarPage} />
          <Route path="/customers"        component={CustomersPage} />
          <Route path="/opportunities"    component={OpportunitiesPage} />
          <Route path="/brain"            component={BrainPage} />
          <Route path="/messages"         component={MessagesPage} />
          <Route path="/settings"         component={() => <EmptyPage title="Settings" />} />
          <Route component={NotFound} />
        </Switch>
      </SidebarLayout>
    </NotificationsProvider>
    </TimeOffProvider>
    </RotaProvider>
    </StaffProvider>
  );
}

// ─── Router ───────────────────────────────────────────────────────────────────

function Router() {
  const { isAuthenticated, isOnboarded, loading } = useAuth();

  if (loading) return <AuthLoadingScreen />;

  return (
    <Switch>
      <Route path="/login">
        {isAuthenticated ? <Redirect to={isOnboarded ? "/dashboard" : "/onboarding"} /> : <LoginPage />}
      </Route>
      <Route path="/signup">
        {isAuthenticated ? <Redirect to={isOnboarded ? "/dashboard" : "/onboarding"} /> : <SignupPage />}
      </Route>
      <Route path="/onboarding">
        {!isAuthenticated ? (
          <Redirect to="/login" />
        ) : isOnboarded ? (
          <Redirect to="/dashboard" />
        ) : (
          <OnboardingPage />
        )}
      </Route>
      <Route path="/">
        <Redirect to={isAuthenticated ? (isOnboarded ? "/dashboard" : "/onboarding") : "/login"} />
      </Route>
      <Route path="/:rest*">
        {!isAuthenticated ? (
          <Redirect to="/login" />
        ) : !isOnboarded ? (
          <Redirect to="/onboarding" />
        ) : (
          <AuthenticatedApp />
        )}
      </Route>
    </Switch>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
