import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Login from "@/pages/login";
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
import { StaffProvider } from "@/contexts/staff-context";
import { RotaProvider } from "@/contexts/rota-context";
import { TimeOffProvider } from "@/contexts/time-off-context";
import { NotificationsProvider } from "@/contexts/notifications-context";

const queryClient = new QueryClient();

function AuthenticatedApp() {
  return (
    <SidebarLayout>
      <Switch>
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/business-profile" component={BusinessProfile} />
        <Route path="/services" component={ServicesPage} />
        <Route path="/staff" component={StaffPage} />
        <Route path="/rota" component={RotaPage} />
        <Route path="/calendar" component={CalendarPage} />
        <Route path="/customers" component={CustomersPage} />
        <Route path="/opportunities" component={OpportunitiesPage} />
        <Route path="/brain" component={BrainPage} />
        <Route path="/messages" component={MessagesPage} />
        <Route path="/settings" component={() => <EmptyPage title="Settings" />} />
        <Route component={NotFound} />
      </Switch>
    </SidebarLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={() => <Redirect to="/login" />} />
      <Route path="/:rest*" component={AuthenticatedApp} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StaffProvider>
      <RotaProvider>
      <TimeOffProvider>
      <NotificationsProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </NotificationsProvider>
      </TimeOffProvider>
      </RotaProvider>
      </StaffProvider>
    </QueryClientProvider>
  );
}

export default App;
