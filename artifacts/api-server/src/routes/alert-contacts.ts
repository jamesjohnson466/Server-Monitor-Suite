import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, alertContactsTable } from "@workspace/db";
import {
  CreateAlertContactBody,
  CreateAlertContactResponse,
  UpdateAlertContactParams,
  UpdateAlertContactBody,
  UpdateAlertContactResponse,
  DeleteAlertContactParams,
  ListAlertContactsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/alert-contacts", async (_req, res): Promise<void> => {
  const rows = await db.select().from(alertContactsTable);
  res.json(ListAlertContactsResponse.parse(rows));
});

router.post("/alert-contacts", async (req, res): Promise<void> => {
  const parsed = CreateAlertContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { enabled, ...rest } = parsed.data;
  const [contact] = await db
    .insert(alertContactsTable)
    .values({ ...rest, enabled: enabled ?? true })
    .returning();

  res.status(201).json(CreateAlertContactResponse.parse(contact));
});

router.patch("/alert-contacts/:id", async (req, res): Promise<void> => {
  const params = UpdateAlertContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAlertContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [contact] = await db
    .update(alertContactsTable)
    .set(parsed.data)
    .where(eq(alertContactsTable.id, params.data.id))
    .returning();

  if (!contact) {
    res.status(404).json({ error: "Alert contact not found" });
    return;
  }

  res.json(UpdateAlertContactResponse.parse(contact));
});

router.delete("/alert-contacts/:id", async (req, res): Promise<void> => {
  const params = DeleteAlertContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(alertContactsTable)
    .where(eq(alertContactsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Alert contact not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
