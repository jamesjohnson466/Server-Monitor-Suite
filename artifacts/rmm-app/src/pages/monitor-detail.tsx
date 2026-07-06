import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { ArrowLeft, Play, Pause, Trash2, Edit, Activity, Settings2, ShieldCheck, Zap } from "lucide-react";
import { useGetMonitor, useGetMonitorCheckHistory, useGetMonitorIncidentHistory, useTriggerCheck, usePauseMonitor, useResumeMonitor, useDeleteMonitor, getGetMonitorQueryKey, getGetMonitorCheckHistoryQueryKey, getGetMonitorIncidentHistoryQueryKey, getListMonitorsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusIndicator } from "@/components/status-indicator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatTime, formatDuration, formatUptime } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { useState } from "react";

export default function MonitorDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useState("");

  const { data: monitor, isLoading } = useGetMonitor(id, { query: { enabled: !!id, queryKey: getGetMonitorQueryKey(id) } });
  const { data: history } = useGetMonitorCheckHistory(id, { query: { enabled: !!id, queryKey: getGetMonitorCheckHistoryQueryKey(id) } });
  const { data: incidents } = useGetMonitorIncidentHistory(id, { query: { enabled: !!id, queryKey: getGetMonitorIncidentHistoryQueryKey(id) } });

  const triggerCheck = useTriggerCheck();
  const pauseMonitor = usePauseMonitor();
  const resumeMonitor = useResumeMonitor();
  const deleteMonitor = useDeleteMonitor();

  const handleAction = (action: any, message: string) => {
    action.mutate({ id }, {
      onSuccess: () => {
        toast({ title: message });
        queryClient.invalidateQueries({ queryKey: getGetMonitorQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetMonitorCheckHistoryQueryKey(id) });
      }
    });
  };

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to delete this monitor?")) {
      deleteMonitor.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Monitor deleted" });
          queryClient.invalidateQueries({ queryKey: getListMonitorsQueryKey() });
          window.location.href = "/monitors"; // crude redirect since we can't import useLocation here without hook rules violation due to condition but let's just do it cleanly via window or fix imports. Actually I'm inside a component.
        }
      });
    }
  };

  if (isLoading || !monitor) {
    return <div className="p-8 text-center animate-pulse text-muted-foreground font-mono">Loading telemetry...</div>;
  }

  // Response time chart data
  const chartData = history ? [...history].reverse().map(h => ({
    time: format(new Date(h.checkedAt), "HH:mm:ss"),
    ms: h.responseTimeMs || 0,
    status: h.status
  })) : [];

  // Build 30-day uptime bar from real check history (90 segments × 8h each)
  const uptimeSegments = (() => {
    const segments = [];
    const now = new Date();
    const SEGMENT_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours per segment
    for (let i = 89; i >= 0; i--) {
      const segEnd = new Date(now.getTime() - i * SEGMENT_DURATION_MS);
      const segStart = new Date(segEnd.getTime() - SEGMENT_DURATION_MS);
      const checksInSegment = (history ?? []).filter((c) => {
        const t = new Date(c.checkedAt).getTime();
        return t >= segStart.getTime() && t < segEnd.getTime();
      });
      let status: "up" | "down" | "nodata" = "nodata";
      if (checksInSegment.length > 0) {
        const anyDown = checksInSegment.some((c) => c.status === "down");
        status = anyDown ? "down" : "up";
      }
      segments.push({ id: i, status, timestamp: segEnd });
    }
    return segments;
  })();

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b">
        <div className="flex items-center gap-4">
          <Link href="/monitors">
            <Button variant="outline" size="icon" className="h-8 w-8 bg-card"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{monitor.name}</h1>
              <Badge variant={monitor.type as any}>{monitor.type}</Badge>
              <StatusIndicator status={monitor.status} />
            </div>
            <p className="text-sm font-mono text-muted-foreground mt-1">
              {monitor.target}{monitor.port ? `:${monitor.port}` : ''}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/monitors/${id}/edit`}>
            <Button variant="outline" size="sm">
              <Edit className="h-4 w-4 mr-2" /> Edit
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => handleAction(triggerCheck, "Manual check triggered")} disabled={triggerCheck.isPending}>
            <Zap className="h-4 w-4 mr-2" /> Check Now
          </Button>
          {monitor.status === 'paused' ? (
            <Button variant="outline" size="sm" onClick={() => handleAction(resumeMonitor, "Monitor resumed")}>
              <Play className="h-4 w-4 mr-2" /> Resume
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => handleAction(pauseMonitor, "Monitor paused")}>
              <Pause className="h-4 w-4 mr-2" /> Pause
            </Button>
          )}
          <Button variant="outline" size="icon" className="text-destructive hover:bg-destructive/10 border-destructive/20" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-card shadow-md">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-lg text-primary"><Activity className="h-6 w-6" /></div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">30-day Uptime</p>
              <h3 className="text-2xl font-bold font-mono">{formatUptime(monitor.uptimePercentage)}</h3>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-md">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-secondary rounded-lg"><Zap className="h-6 w-6 text-foreground" /></div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Latest Response</p>
              <h3 className="text-2xl font-bold font-mono">{formatTime(monitor.lastResponseTimeMs)}</h3>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-md md:col-span-2">
          <CardContent className="p-4 flex h-full items-center">
            <div className="w-full space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Uptime Bar (30 Days)</span>
                <span className="font-mono text-xs">90 segments</span>
              </div>
              <div className="flex gap-[2px] h-8 w-full">
                {uptimeSegments.map((seg) => (
                  <Tooltip key={seg.id}>
                    <TooltipTrigger asChild>
                      <div 
                        className={`flex-1 rounded-sm opacity-80 hover:opacity-100 transition-opacity ${seg.status === 'up' ? 'bg-success' : seg.status === 'down' ? 'bg-destructive' : 'bg-muted'}`}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="font-mono text-xs">
                      {format(seg.timestamp, "MMM d, HH:mm")} - {seg.status.toUpperCase()}
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card className="shadow-md border-muted">
            <CardHeader className="py-4 border-b">
              <CardTitle className="text-base font-semibold">Response Time (Last 100 checks)</CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} minTickGap={30} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '6px', fontSize: '12px', fontFamily: 'var(--font-mono)' }}
                      labelStyle={{ color: 'hsl(var(--muted-foreground))', marginBottom: '4px' }}
                    />
                    <Line type="monotone" dataKey="ms" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: 'hsl(var(--primary))', stroke: 'hsl(var(--background))' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-md border-muted overflow-hidden">
            <CardHeader className="py-4 border-b bg-muted/20">
              <CardTitle className="text-base font-semibold">Recent Checks</CardTitle>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/10 hover:bg-muted/10">
                  <TableHead className="w-[180px]">Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Response</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history?.slice(0, 10).map((check) => (
                  <TableRow key={check.id} className="text-sm font-mono">
                    <TableCell className="text-muted-foreground">
                      {format(new Date(check.checkedAt), "MM-dd HH:mm:ss")}
                    </TableCell>
                    <TableCell>
                      <span className={check.status === 'up' ? 'text-success' : 'text-destructive font-bold'}>
                        {check.status.toUpperCase()}
                      </span>
                    </TableCell>
                    <TableCell>{formatTime(check.responseTimeMs)}</TableCell>
                    <TableCell className="text-xs truncate max-w-[150px] text-muted-foreground" title={check.errorMessage || ""}>
                      {check.errorMessage || "OK"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="shadow-md border-muted">
            <CardHeader className="py-4 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <Settings2 className="h-4 w-4" /> Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <dl className="divide-y divide-border text-sm">
                <div className="flex justify-between px-4 py-3">
                  <dt className="text-muted-foreground">Interval</dt>
                  <dd className="font-mono">{monitor.intervalSeconds}s</dd>
                </div>
                <div className="flex justify-between px-4 py-3">
                  <dt className="text-muted-foreground">Timeout</dt>
                  <dd className="font-mono">{monitor.timeoutMs}ms</dd>
                </div>
                {monitor.config?.expectedStatusCode && (
                  <div className="flex justify-between px-4 py-3">
                    <dt className="text-muted-foreground">Expected Code</dt>
                    <dd className="font-mono">{monitor.config.expectedStatusCode}</dd>
                  </div>
                )}
                {monitor.config?.keyword && (
                  <div className="flex justify-between px-4 py-3">
                    <dt className="text-muted-foreground">Keyword Match</dt>
                    <dd className="font-mono">"{monitor.config.keyword}"</dd>
                  </div>
                )}
                {monitor.config?.tlsEnabled !== undefined && (
                  <div className="flex justify-between px-4 py-3">
                    <dt className="text-muted-foreground">TLS/SSL</dt>
                    <dd className="font-mono">{monitor.config.tlsEnabled ? 'Yes' : 'No'}</dd>
                  </div>
                )}
                <div className="flex justify-between px-4 py-3 bg-muted/10">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="font-mono text-xs">{format(new Date(monitor.createdAt), "yyyy-MM-dd")}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="shadow-md border-muted">
            <CardHeader className="py-4 border-b bg-destructive/5 text-destructive">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Incident History
              </CardTitle>
            </CardHeader>
            <div className="p-0">
              {!incidents || incidents.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No incidents recorded.</div>
              ) : (
                <ul className="divide-y divide-border">
                  {incidents.slice(0, 5).map(inc => (
                    <li key={inc.id} className="p-4 space-y-1">
                      <div className="flex justify-between items-start">
                        <span className="font-semibold text-sm">
                          {inc.status === 'open' ? <span className="text-destructive flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-destructive animate-pulse" /> OPEN</span> : <span className="text-success">RESOLVED</span>}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatDuration(inc.durationSeconds)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">
                        {format(new Date(inc.startedAt), "MMM d, HH:mm")}
                      </p>
                      {inc.cause && <p className="text-xs mt-2 border-l-2 border-muted pl-2 text-muted-foreground">{inc.cause}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
