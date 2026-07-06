import { useState } from "react";
import { Link } from "wouter";
import { Plus, Search, Play, Pause, Trash2, MoreHorizontal, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusIndicator } from "@/components/status-indicator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { 
  useListMonitors, 
  usePauseMonitor, 
  useResumeMonitor, 
  useTriggerCheck, 
  useDeleteMonitor,
  getListMonitorsQueryKey
} from "@workspace/api-client-react";
import { formatUptime, formatTime } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";

export default function MonitorsList() {
  const [searchTerm, setSearchTerm] = useState("");
  const { data: monitors, isLoading } = useListMonitors();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const pauseMonitor = usePauseMonitor();
  const resumeMonitor = useResumeMonitor();
  const triggerCheck = useTriggerCheck();
  const deleteMonitor = useDeleteMonitor();

  const handleAction = (action: any, id: number, message: string) => {
    action.mutate({ id }, {
      onSuccess: () => {
        toast({ title: message });
        queryClient.invalidateQueries({ queryKey: getListMonitorsQueryKey() });
      },
      onError: () => {
        toast({ title: "Action failed", variant: "destructive" });
      }
    });
  };

  const filteredMonitors = monitors?.filter(m => 
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    m.target.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monitors</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage and track all infrastructure endpoints.</p>
        </div>
        <Link href="/monitors/new">
          <Button className="gap-2 shadow-[0_0_15px_rgba(59,130,246,0.3)]">
            <Plus className="h-4 w-4" />
            Create Monitor
          </Button>
        </Link>
      </div>

      <Card className="border-muted shadow-md">
        <CardHeader className="p-4 sm:px-6 sm:py-4 border-b">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search monitors by name or target..." 
              className="border-0 shadow-none focus-visible:ring-0 bg-transparent px-2"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6 w-[300px]">Name / Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Uptime</TableHead>
                <TableHead>Response Time</TableHead>
                <TableHead className="text-right pr-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-6"><div className="h-10 w-48 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-16 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-16 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-12 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-16 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : filteredMonitors?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    No monitors found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredMonitors?.map((monitor) => (
                  <TableRow key={monitor.id} className="group">
                    <TableCell className="pl-6">
                      <div className="flex flex-col">
                        <Link href={`/monitors/${monitor.id}`} className="font-semibold hover:underline">
                          {monitor.name}
                        </Link>
                        <span className="text-xs text-muted-foreground font-mono truncate max-w-[250px]">
                          {monitor.target}{monitor.port ? `:${monitor.port}` : ''}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator status={monitor.status} />
                    </TableCell>
                    <TableCell>
                      <Badge variant={monitor.type as any}>{monitor.type}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {formatUptime(monitor.uptimePercentage)}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {formatTime(monitor.lastResponseTimeMs)}
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/monitors/${monitor.id}/edit`}>
                              <Pencil className="h-4 w-4 mr-2" /> Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleAction(triggerCheck, monitor.id, "Check triggered")}>
                            <Play className="h-4 w-4 mr-2" /> Check Now
                          </DropdownMenuItem>
                          {monitor.status === "paused" ? (
                            <DropdownMenuItem onClick={() => handleAction(resumeMonitor, monitor.id, "Monitor resumed")}>
                              <Play className="h-4 w-4 mr-2" /> Resume
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => handleAction(pauseMonitor, monitor.id, "Monitor paused")}>
                              <Pause className="h-4 w-4 mr-2" /> Pause
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem 
                            className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                            onClick={() => handleAction(deleteMonitor, monitor.id, "Monitor deleted")}
                          >
                            <Trash2 className="h-4 w-4 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
