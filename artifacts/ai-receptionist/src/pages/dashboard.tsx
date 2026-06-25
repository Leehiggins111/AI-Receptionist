import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, MessageSquare, CalendarCheck } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";

export default function Dashboard() {
  const stats = [
    {
      title: "Total Customers",
      value: "0",
      description: "0 added this week",
      icon: Users,
    },
    {
      title: "Messages Handled",
      value: "0",
      description: "0 handled today",
      icon: MessageSquare,
    },
    {
      title: "Upcoming Appointments",
      value: "0",
      description: "0 scheduled for tomorrow",
      icon: CalendarCheck,
    },
  ];

  return (
    <PageContainer>
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          Welcome back. Here's what's happening with your business today.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="border-none shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <Icon className="h-5 w-5 text-primary opacity-80" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-none shadow-sm mt-8">
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-lg">
            No recent activity to display
          </div>
        </CardContent>
      </Card>
    </div>
    </PageContainer>
  );
}
