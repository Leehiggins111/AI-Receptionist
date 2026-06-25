import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Building2, 
  Settings, 
  Users, 
  MessageSquare, 
  CalendarDays,
  Menu,
  Briefcase,
  UserCog,
  ClipboardList,
  Lightbulb,
  Bot,
  Bell,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { useNotifications } from "@/contexts/notifications-context";
import { NotificationsPanel } from "@/components/notifications-panel";

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileOpen,  setIsMobileOpen]  = useState(false);
  const [notifOpen,     setNotifOpen]     = useState(false);

  // Quick health check to ensure API is reachable
  useHealthCheck({ query: { queryKey: getHealthCheckQueryKey(), retry: false } });
  const { unreadCount } = useNotifications();

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Business Profile", href: "/business-profile", icon: Building2 },
    { name: "Services", href: "/services", icon: Briefcase },
    { name: "Staff", href: "/staff", icon: UserCog },
    { name: "Rota", href: "/rota", icon: ClipboardList },
    { name: "Calendar", href: "/calendar", icon: CalendarDays },
    { name: "Customers", href: "/customers", icon: Users },
    { name: "Opportunities", href: "/opportunities", icon: Lightbulb },
    { name: "AI Receptionist", href: "/brain", icon: Bot },
    { name: "Messages", href: "/messages", icon: MessageSquare },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <NotificationsPanel open={notifOpen} onClose={() => setNotifOpen(false)} />

      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`
          fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 ease-in-out md:relative md:translate-x-0
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="h-full flex flex-col">
          <div className="flex items-center h-16 px-6 border-b border-sidebar-border">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center mr-3">
              <span className="text-white font-bold text-lg">AI</span>
            </div>
            <span className="text-lg font-semibold text-sidebar-foreground">Receptionist</span>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = location === item.href;
              const Icon = item.icon;
              
              return (
                <Link key={item.name} href={item.href}>
                  <div 
                    data-testid={`nav-${item.name.toLowerCase().replace(" ", "-")}`}
                    className={`
                      flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer
                      ${isActive 
                        ? "bg-sidebar-primary text-sidebar-primary-foreground" 
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      }
                    `}
                    onClick={() => setIsMobileOpen(false)}
                  >
                    <Icon className={`w-5 h-5 mr-3 ${isActive ? "text-sidebar-primary-foreground" : "text-muted-foreground"}`} />
                    {item.name}
                  </div>
                </Link>
              );
            })}
          </nav>
          
          {/* Notifications bell */}
          <div className="px-4 py-2 border-t border-sidebar-border">
            <button
              onClick={() => setNotifOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-sidebar-accent transition-colors group"
            >
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-muted-foreground group-hover:text-sidebar-accent-foreground" />
                <span className="text-sm font-medium text-sidebar-foreground group-hover:text-sidebar-accent-foreground">
                  Notifications
                </span>
              </div>
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <div className="p-4 border-t border-sidebar-border">
            <div className="flex items-center">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-medium">
                AD
              </div>
              <div className="ml-3 flex-1 overflow-hidden">
                <p className="text-sm font-medium text-foreground truncate">Admin User</p>
                <p className="text-xs text-muted-foreground truncate">admin@business.com</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 flex items-center justify-between px-4 md:px-8 border-b bg-card md:hidden">
          <div className="flex items-center">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center mr-3">
              <span className="text-white font-bold text-sm">AI</span>
            </div>
            <span className="text-lg font-semibold text-foreground">Receptionist</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setIsMobileOpen(true)}>
            <Menu className="h-6 w-6" />
          </Button>
        </header>

        <main className="flex-1 overflow-hidden bg-background">
          {children}
        </main>
      </div>
    </div>
  );
}
