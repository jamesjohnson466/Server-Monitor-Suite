import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, monitorsTable, checkResultsTable, incidentsTable } from "@workspace/db";
import {
  CreateMonitorBody,
  CreateMonitorResponse,
  GetMonitorParams,
  GetMonitorResponse,
  UpdateMonitorParams,
  UpdateMonitorBody,
  UpdateMonitorResponse,
  DeleteMonitorParams,
  PauseMonitorParams,
  PauseMonitorResponse,
  ResumeMonitorParams,
  ResumeMonitorResponse,
  TriggerCheckParams,
  TriggerCheckResponse,
  ListMonitorsQueryParams,
  ListMonitorsResponse,
} from "@workspace/api-zod";
import { performCheck } from "../lib/checker";

const router: IRouter = Router();

router.get("/monitors", async (req, res): Promise<void> => {
  const parsed = ListMonitorsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let rows;
  if (parsed.data.type && parsed.data.status) {
    rows = await db.select().from(monitorsTable).where(
      and(eq(monitorsTable.type, parsed.data.type), eq(monitorsTable.status, parsed.data.status))
    );
  } else if (parsed.data.type) {
    rows = await db.select().from(monitorsTable).where(eq(monitorsTable.type, parsed.data.type));
  } else if (parsed.data.status) {
    rows = await db.select().from(monitorsTable).where(eq(monitorsTable.status, parsed.data.status));
  } else {
    rows = await db.select().from(monitorsTable);
  }

  res.json(ListMonitorsResponse.parse(rows));
});

router.post("/monitors", async (req, res): Promise<void> => {
  const parsed = CreateMonitorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { intervalSeconds, timeoutMs, config, ...rest } = parsed.data;
  const [monitor] = await db
    .insert(monitorsTable)
    .values({
      ...rest,
      intervalSeconds: intervalSeconds ?? 60,
      timeoutMs: timeoutMs ?? 5000,
      config: config ?? null,
      status: "pending",
      uptimePercentage: 100,
    })
    .returning();

  res.status(201).json(CreateMonitorResponse.parse(monitor));
});

router.get("/monitors/:id", async (req, res): Promise<void> => {
  const params = GetMonitorParams.safeParse(req.params);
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

  res.json(GetMonitorResponse.parse(monitor));
});

router.patch("/monitors/:id", async (req, res): Promise<void> => {
  const params = UpdateMonitorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateMonitorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [monitor] = await db
    .update(monitorsTable)
    .set(parsed.data)
    .where(eq(monitorsTable.id, params.data.id))
    .returning();

  if (!monitor) {
    res.status(404).json({ error: "Monitor not found" });
    return;
  }

  res.json(UpdateMonitorResponse.parse(monitor));
});

router.delete("/monitors/:id", async (req, res): Promise<void> => {
  const params = DeleteMonitorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(monitorsTable)
    .where(eq(monitorsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Monitor not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/monitors/:id/pause", async (req, res): Promise<void> => {
  const params = PauseMonitorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [monitor] = await db
    .update(monitorsTable)
    .set({ status: "paused" })
    .where(eq(monitorsTable.id, params.data.id))
    .returning();

  if (!monitor) {
    res.status(404).json({ error: "Monitor not found" });
    return;
  }

  res.json(PauseMonitorResponse.parse(monitor));
});

router.post("/monitors/:id/resume", async (req, res): Promise<void> => {
  const params = ResumeMonitorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [monitor] = await db
    .update(monitorsTable)
    .set({ status: "pending" })
    .where(eq(monitorsTable.id, params.data.id))
    .returning();

  if (!monitor) {
    res.status(404).json({ error: "Monitor not found" });
    return;
  }

  res.json(ResumeMonitorResponse.parse(monitor));
});

router.post("/monitors/:id/check", async (req, res): Promise<void> => {
  const params = TriggerCheckParams.safeParse(req.params);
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

  const outcome = await performCheck({
    type: monitor.type,
    target: monitor.target,
    port: monitor.port,
    timeoutMs: monitor.timeoutMs,
    config: monitor.config,
  });

  const [result] = await db
    .insert(checkResultsTable)
    .values({
      monitorId: monitor.id,
      checkedAt: new Date(),
      status: outcome.status,
      responseTimeMs: outcome.responseTimeMs ?? undefined,
      errorMessage: outcome.errorMessage ?? undefined,
      metadata: outcome.metadata ?? undefined,
    })
    .returning();

  // Update monitor status
  await db
    .update(monitorsTable)
    .set({
      status: outcome.status,
      lastCheckedAt: new Date(),
      lastResponseTimeMs: outcome.responseTimeMs ?? undefined,
    })
    .where(eq(monitorsTable.id, monitor.id));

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
      .where(and(eq(incidentsTable.monitorId, monitor.id), eq(incidentsTable.status, "open")));

    for (const incident of openIncidents) {
      const durationSeconds = Math.round(
        (Date.now() - incident.startedAt.getTime()) / 1000
      );
      await db
        .update(incidentsTable)
        .set({ status: "resolved", resolvedAt: new Date(), durationSeconds })
        .where(eq(incidentsTable.id, incident.id));
    }
  }

  res.json(TriggerCheckResponse.parse(result));
});

export default router;
