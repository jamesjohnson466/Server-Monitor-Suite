import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { monitorsTable } from "./monitors";

export const incidentStatusEnum = pgEnum("incident_status", [
  "open",
  "resolved",
]);

export const incidentsTable = pgTable("incidents", {
  id: serial("id").primaryKey(),
  monitorId: integer("monitor_id")
    .notNull()
    .references(() => monitorsTable.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  durationSeconds: integer("duration_seconds"),
  status: incidentStatusEnum("status").notNull().default("open"),
  cause: text("cause"),
});

export const insertIncidentSchema = createInsertSchema(incidentsTable).omit({
  id: true,
});

export type InsertIncident = z.infer<typeof insertIncidentSchema>;
export type Incident = typeof incidentsTable.$inferSelect;
