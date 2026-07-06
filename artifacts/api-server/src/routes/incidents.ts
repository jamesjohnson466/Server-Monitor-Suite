import { Router, type IRouter } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { db, monitorsTable, incidentsTable } from "@workspace/db";
import {
  GetMonitorIncidentHistoryParams,
  GetMonitorIncidentHistoryResponse,
  ListIncidentsQueryParams,
  ListIncidentsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

// Helper to join incident with monitor name/type
async function getIncidentsWithMonitor(
  filter?: { monitorId?: number; status?: string },
  limit = 50
) {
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
    .where(
      filter?.monitorId
        ? eq(incidentsTable.monitorId, filter.monitorId)
        : filter?.status
        ? sql`${incidentsTable.status} = ${filter.status}`
        : undefined
    )
    .orderBy(desc(incidentsTable.startedAt))
    .limit(limit);
  return rows;
}

router.get("/monitors/:id/incidents", async (req, res): Promise<void> => {
  const params = GetMonitorIncidentHistoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [monitor] = await db
    .select()
    .from(monitorsTable)
    .where(eq(monitorsTable.id, params.data.id));

  if (!monitor) {
    res.status(404).json({ error: "Monitor not found" });
    return;
  }

  const rows = await getIncidentsWithMonitor({ monitorId: params.data.id });
  res.json(GetMonitorIncidentHistoryResponse.parse(rows));
});

router.get("/incidents", async (req, res): Promise<void> => {
  const parsed = ListIncidentsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 50;
  const rows = await getIncidentsWithMonitor(
    parsed.data.status ? { status: parsed.data.status } : undefined,
    limit
  );
  res.json(ListIncidentsResponse.parse(rows));
});

export default router;
