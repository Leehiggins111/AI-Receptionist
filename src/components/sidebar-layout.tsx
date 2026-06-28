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
import { useNotifications } from "@/contexts/notifications-context";
import { NotificationsPanel } from "@/components/notifications-panel";
import { useAuth } from "@/contexts/auth-context";
import { hasFeature, type FeatureKey } from "@/data/workspace";

// ─── Nav item definitions ─────────────────────────────────────────────────────

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** If set, the nav item is only shown when the workspace has this feature. */
  feature?: FeatureKey;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { name: "Dashboard",        href: "/dashboard",        icon: LayoutDashboard },
  { name: "Business Profile", href: "/business-profile", icon: Building2,    feature: "business_profile" },
  { name: "Services",         href: "/services",         icon: Briefcase,    feature: "services" },
  { name: "Staff",            href: "/staff",            icon: UserCog,      feature: "staff" },
  { name: "Rota",             href: "/rota",             icon: ClipboardList, feature: "rota" },
  { name: "Calendar",         href: "/calendar",         icon: CalendarDays, feature: "calendar" },
  { name: "Customers",        href: "/customers",        icon: Users,        feature: "customers" },
  { name: "Opportunities",    href: "/opportunities",    icon: Lightbulb },
  { name: "AI Receptionist",  href: "/brain",            icon: Bot,          feature: "ai_receptionist" },
  { name: "Messages",         href: "/messages",         icon: MessageSquare, feature: "messages" },
  { name: "Settings",         href: "/settings",         icon: Settings },
];

// ─── Layout ───────────────────────────────────────────────────────────────────

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileOpen,  setIsMobileOpen]  = useState(false);
  const [notifOpen,     setNotifOpen]     = useState(false);

  const { unreadCount } = useNotifications();
  const { workspace, user } = useAuth();

  // Filter nav items based on the user's workspace plan.
  // If workspace isn't loaded yet, show only always-visible items.
  const navItems = ALL_NAV_ITEMS.filter(item => {
    if (!item.feature) return true;          // always visible (Dashboard, Opportunities, Settings)
    if (!workspace) return false;            // workspace not loaded yet — hide feature-gated items
    return hasFeature(workspace, item.feature);
  });

  // Display name and initials for the footer
  const displayName = user?.user_metadata?.full_name ?? user?.email ?? "User";
  const displayEmail = user?.email ?? "";
  const initials = displayName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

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
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-medium text-sm">
                {initials}
              </div>
              <div className="ml-3 flex-1 overflow-hidden">
                <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{displayEmail}</p>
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
