import { useState } from "react";
import { format } from "date-fns";
import { useListIncidents } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusIndicator } from "@/components/status-indicator";
import { Badge } from "@/components/ui/badge";
import { formatDuration } from "@/lib/utils";

export default function IncidentsList() {
  const { data: incidents, isLoading } = useListIncidents();

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Incidents</h1>
        <p className="text-muted-foreground mt-1 text-sm">Historical record of all downtime events.</p>
      </div>

      <Card className="border-muted shadow-md">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Monitor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started At</TableHead>
                <TableHead>Resolved At</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Cause</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-6"><div className="h-5 w-32 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-16 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-24 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-24 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-16 bg-muted/50 rounded animate-pulse" /></TableCell>
                    <TableCell><div className="h-5 w-40 bg-muted/50 rounded animate-pulse" /></TableCell>
                  </TableRow>
                ))
              ) : incidents?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    No incidents recorded.
                  </TableCell>
                </TableRow>
              ) : (
                incidents?.map((incident) => (
                  <TableRow key={incident.id} className="group">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-2">
                        <Link href={`/monitors/${incident.monitorId}`} className="font-semibold hover:underline">
                          {incident.monitorName}
                        </Link>
                        <Badge variant={incident.monitorType as any} className="scale-75 origin-left">{incident.monitorType}</Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusIndicator status={incident.status as any} />
                    </TableCell>
                    <TableCell className="font-mono text-sm whitespace-nowrap">
                      {format(new Date(incident.startedAt), "yyyy-MM-dd HH:mm:ss")}
                    </TableCell>
                    <TableCell className="font-mono text-sm whitespace-nowrap text-muted-foreground">
                      {incident.resolvedAt ? format(new Date(incident.resolvedAt), "yyyy-MM-dd HH:mm:ss") : '-'}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {formatDuration(incident.durationSeconds)}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                      {incident.cause || '-'}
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
