import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, monitorsTable, checkResultsTable } from "@workspace/db";
import {
  GetMonitorCheckHistoryParams,
  GetMonitorCheckHistoryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/monitors/:id/checks", async (req, res): Promise<void> => {
  const params = GetMonitorCheckHistoryParams.safeParse(req.params);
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

  const rows = await db
    .select()
    .from(checkResultsTable)
    .where(eq(checkResultsTable.monitorId, params.data.id))
    .orderBy(desc(checkResultsTable.checkedAt))
    .limit(100);

  res.json(GetMonitorCheckHistoryResponse.parse(rows));
});

export default router;
