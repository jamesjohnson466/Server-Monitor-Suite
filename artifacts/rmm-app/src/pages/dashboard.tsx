import { AlertTriangle, Plus, Server, Activity, Clock, Search } from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusIndicator } from "@/components/status-indicator";
import { useGetDashboardSummary, useGetUptimeChart, useGetMonitorStatusBreakdown, useGetRecentIncidents } from "@workspace/api-client-react";
import { formatTime, formatUptime } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { format } from "date-fns";

const CHART_COLORS = {
  https: 'hsl(var(--chart-1))',
  tcp: 'hsl(var(--chart-2))',
  icmp: 'hsl(var(--chart-3))',
  udp: 'hsl(var(--chart-4))',
  smtp: 'hsl(var(--chart-5))',
  imap: 'hsl(var(--chart-1))', // reuse
};

export default function Dashboard() {
  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary();
  const { data: uptimeData } = useGetUptimeChart({ hours: 24 });
  const { data: breakdownData } = useGetMonitorStatusBreakdown();
  const { data: recentIncidents } = useGetRecentIncidents({ limit: 5 });

  if (isSummaryLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse bg-muted/20"><CardHeader className="h-24"></CardHeader></Card>
          ))}
        </div>
      </div>
    );
  }

  const chartData = uptimeData?.map(d => ({
    time: format(new Date(d.timestamp), "HH:mm"),
    up: d.upCount,
    down: d.downCount,
  })) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">System Overview</h1>
        <div className="flex items-center gap-3">
          <Link href="/monitors/new">
            <Button size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              Add Monitor
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overall Uptime</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-success">
              {summary ? formatUptime(summary.overallUptimePercentage) : '-'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Last 30 days</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Monitors</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{summary?.totalMonitors || 0}</div>
            <div className="flex gap-2 text-xs text-muted-foreground mt-1">
              <span className="text-success">{summary?.upCount || 0} up</span>
              <span>&bull;</span>
              <span className="text-destructive">{summary?.downCount || 0} down</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Open Incidents</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-destructive">{summary?.openIncidents || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Require immediate attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{formatTime(summary?.avgResponseTimeMs)}</div>
            <p className="text-xs text-muted-foreground mt-1">Across all endpoints</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Uptime Over Time (24h)</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorUp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '6px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Area type="monotone" dataKey="up" stroke="hsl(var(--success))" fillOpacity={1} fill="url(#colorUp)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Monitor Types</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center items-center h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={breakdownData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="total"
                  nameKey="type"
                >
                  {breakdownData?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[entry.type as keyof typeof CHART_COLORS] || CHART_COLORS.https} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '6px' }}
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Incidents</CardTitle>
        </CardHeader>
        <CardContent>
          {!recentIncidents || recentIncidents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground flex flex-col items-center">
              <Search className="h-8 w-8 mb-2 opacity-20" />
              <p>No recent incidents to display.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {recentIncidents.map(incident => (
                <div key={incident.id} className="flex items-center justify-between p-4 border rounded-lg bg-card/50">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Link href={`/monitors/${incident.monitorId}`} className="font-semibold hover:underline">
                        {incident.monitorName}
                      </Link>
                      <StatusIndicator status={incident.status} />
                    </div>
                    <div className="text-sm text-muted-foreground font-mono">
                      Started: {format(new Date(incident.startedAt), "MMM d, HH:mm:ss")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">{incident.cause || "Unknown cause"}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
