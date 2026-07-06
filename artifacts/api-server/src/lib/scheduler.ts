import { eq, and, sql } from "drizzle-orm";
import {
  db,
  monitorsTable,
  checkResultsTable,
  incidentsTable,
} from "@workspace/db";
import { performCheck } from "./checker";
import { logger } from "./logger";

// Track last check times to respect intervals
const lastCheckTime = new Map<number, number>();

async function runCheck(monitorId: number): Promise<void> {
  const [monitor] = await db
    .select()
    .from(monitorsTable)
    .where(eq(monitorsTable.id, monitorId));

  if (!monitor || monitor.status === "paused") return;

  const outcome = await performCheck({
    type: monitor.type,
    target: monitor.target,
    port: monitor.port,
    timeoutMs: monitor.timeoutMs,
    config: monitor.config,
  });

  // Insert check result
  await db.insert(checkResultsTable).values({
    monitorId: monitor.id,
    checkedAt: new Date(),
    status: outcome.status,
    responseTimeMs: outcome.responseTimeMs ?? undefined,
    errorMessage: outcome.errorMessage ?? undefined,
    metadata: outcome.metadata ?? undefined,
  });

  // Handle incident transitions
  if (outcome.status === "down" && monitor.status === "up") {
    await db.insert(incidentsTable).values({
      monitorId: monitor.id,
      startedAt: new Date(),
      status: "open",
      cause: outcome.errorMessage ?? "Check failed",
    });
  } else if (outcome.status === "up" && monitor.status === "down") {
    const openIncidents = await db
      .select()
      .from(incidentsTable)
      .where(
        and(
          eq(incidentsTable.monitorId, monitor.id),
          eq(incidentsTable.status, "open")
        )
      );

    for (const incident of openIncidents) {
      const durationSeconds = Math.round(
        (Date.now() - incident.startedAt.getTime()) / 1000
      );
      await db
        .update(incidentsTable)
        .set({
          status: "resolved",
          resolvedAt: new Date(),
          durationSeconds,
        })
        .where(eq(incidentsTable.id, incident.id));
    }
  }

  // Recalculate uptime from last 30 days of results
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const stats = await db.execute(sql`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'up' THEN 1 ELSE 0 END) AS up_count
    FROM check_results
    WHERE monitor_id = ${monitor.id}
      AND checked_at > ${thirtyDaysAgo}
  `);

  const row = stats.rows[0] as { total: string; up_count: string } | undefined;
  const total = parseInt(row?.total ?? "1", 10);
  const upCount = parseInt(row?.up_count ?? "1", 10);
  const uptimePercentage = total > 0 ? (upCount / total) * 100 : 100;

  await db
    .update(monitorsTable)
    .set({
      status: outcome.status,
      lastCheckedAt: new Date(),
      lastResponseTimeMs: outcome.responseTimeMs ?? undefined,
      uptimePercentage: Math.round(uptimePercentage * 100) / 100,
    })
    .where(eq(monitorsTable.id, monitor.id));

  logger.debug(
    { monitorId, status: outcome.status, responseTimeMs: outcome.responseTimeMs },
    "Check complete"
  );
}

async function tick(): Promise<void> {
  try {
    const monitors = await db
      .select({
        id: monitorsTable.id,
        intervalSeconds: monitorsTable.intervalSeconds,
        status: monitorsTable.status,
      })
      .from(monitorsTable)
      .where(sql`${monitorsTable.status} != 'paused'`);

    const now = Date.now();
    for (const monitor of monitors) {
      const last = lastCheckTime.get(monitor.id) ?? 0;
      const intervalMs = monitor.intervalSeconds * 1000;
      if (now - last >= intervalMs) {
        lastCheckTime.set(monitor.id, now);
        runCheck(monitor.id).catch((err) => {
          logger.error({ err, monitorId: monitor.id }, "Check failed unexpectedly");
        });
      }
    }
  } catch (err) {
    logger.error({ err }, "Scheduler tick error");
  }
}

export function startScheduler(): void {
  logger.info("Monitor scheduler started");
  // Run tick every 10 seconds
  setInterval(() => { void tick(); }, 10_000);
  // Kick off immediately
  void tick();
}
