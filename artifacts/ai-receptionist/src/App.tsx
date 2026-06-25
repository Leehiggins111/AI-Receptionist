import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import BusinessProfile from "@/pages/business-profile";
import ServicesPage from "@/pages/services";
import EmptyPage from "@/pages/empty-page";
import CalendarPage from "@/pages/calendar-page";
import { SidebarLayout } from "@/components/layout/sidebar-layout";

const queryClient = new QueryClient();

function AuthenticatedApp() {
  return (
    <SidebarLayout>
      <Switch>
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/business-profile" component={BusinessProfile} />
        <Route path="/services" component={ServicesPage} />
        <Route path="/calendar" component={CalendarPage} />
        <Route path="/customers" component={() => <EmptyPage title="Customers" />} />
        <Route path="/messages" component={() => <EmptyPage title="Messages" />} />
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
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
