import { Router, type IRouter } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { db, monitorsTable, checkResultsTable, incidentsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetRecentIncidentsQueryParams,
  GetRecentIncidentsResponse,
  GetUptimeChartQueryParams,
  GetUptimeChartResponse,
  GetMonitorStatusBreakdownResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const monitors = await db.select().from(monitorsTable);
  const totalMonitors = monitors.length;
  const upCount = monitors.filter((m) => m.status === "up").length;
  const downCount = monitors.filter((m) => m.status === "down").length;
  const pausedCount = monitors.filter((m) => m.status === "paused").length;
  const pendingCount = monitors.filter((m) => m.status === "pending").length;

  const overallUptimePercentage =
    monitors.length > 0
      ? monitors.reduce((acc, m) => acc + (m.uptimePercentage ?? 100), 0) /
        monitors.length
      : 100;

  const openIncidents = await db
    .select()
    .from(incidentsTable)
    .where(eq(incidentsTable.status, "open"));

  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentChecks = await db.execute(sql`
    SELECT COUNT(*) as count FROM check_results
    WHERE checked_at > ${twentyFourHoursAgo}
  `);
  const checksLast24h = parseInt(
    (recentChecks.rows[0] as { count: string })?.count ?? "0",
    10
  );

  const avgResponseTimeResult = await db.execute(sql`
    SELECT AVG(response_time_ms) as avg FROM check_results
    WHERE checked_at > ${twentyFourHoursAgo} AND response_time_ms IS NOT NULL
  `);
  const avgResponseTimeMs = parseFloat(
    (avgResponseTimeResult.rows[0] as { avg: string | null })?.avg ?? "0"
  ) || null;

  const summary = {
    totalMonitors,
    upCount,
    downCount,
    pausedCount,
    pendingCount,
    overallUptimePercentage: Math.round(overallUptimePercentage * 100) / 100,
    openIncidents: openIncidents.length,
    checksLast24h,
    avgResponseTimeMs: avgResponseTimeMs ? Math.round(avgResponseTimeMs) : null,
  };

  res.json(GetDashboardSummaryResponse.parse(summary));
});

router.get("/dashboard/recent-incidents", async (req, res): Promise<void> => {
  const parsed = GetRecentIncidentsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 10;
  const rows = await db
    .select({
      id: incidentsTable.id,
      monitorId: incidentsTable.monitorId,
      monitorName: monitorsTable.name,
      monitorType: monitorsTable.type,
      startedAt: incidentsTable.startedAt,
      resolvedAt: incidentsTable.resolvedAt,
      durationSeconds: incidentsTable.durationSeconds,
      status: incidentsTable.status,
      cause: incidentsTable.cause,
    })
    .from(incidentsTable)
    .innerJoin(monitorsTable, eq(incidentsTable.monitorId, monitorsTable.id))
    .orderBy(desc(incidentsTable.startedAt))
    .limit(limit);

  res.json(GetRecentIncidentsResponse.parse(rows));
});

router.get("/dashboard/uptime-chart", async (req, res): Promise<void> => {
  const parsed = GetUptimeChartQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const hours = parsed.data.hours ?? 24;
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  // Group checks by hour bucket
  const result = await db.execute(sql`
    SELECT
      date_trunc('hour', checked_at) AS bucket,
      SUM(CASE WHEN status = 'up' THEN 1 ELSE 0 END)::int AS up_count,
      SUM(CASE WHEN status = 'down' THEN 1 ELSE 0 END)::int AS down_count,
      COUNT(*)::int AS total_count
    FROM check_results
    WHERE checked_at > ${since}
    GROUP BY bucket
    ORDER BY bucket ASC
  `);

  type BucketRow = { bucket: Date; up_count: number; down_count: number; total_count: number };
  const points = (result.rows as BucketRow[]).map((row) => ({
    timestamp: row.bucket instanceof Date ? row.bucket.toISOString() : String(row.bucket),
    upCount: Number(row.up_count),
    downCount: Number(row.down_count),
    totalCount: Number(row.total_count),
  }));

  res.json(GetUptimeChartResponse.parse(points));
});

router.get("/dashboard/monitor-status-breakdown", async (_req, res): Promise<void> => {
  const types = ["https", "tcp", "icmp", "udp", "smtp", "imap"] as const;
  const monitors = await db.select().from(monitorsTable);

  const breakdown = types.map((type) => {
    const group = monitors.filter((m) => m.type === type);
    return {
      type,
      total: group.length,
      up: group.filter((m) => m.status === "up").length,
      down: group.filter((m) => m.status === "down").length,
      paused: group.filter((m) => m.status === "paused").length,
    };
  }).filter((b) => b.total > 0);

  res.json(GetMonitorStatusBreakdownResponse.parse(breakdown));
});

export default router;
