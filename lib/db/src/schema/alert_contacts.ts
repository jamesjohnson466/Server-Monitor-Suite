import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const alertContactTypeEnum = pgEnum("alert_contact_type", [
  "email",
  "webhook",
  "slack",
]);

export const alertContactsTable = pgTable("alert_contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: alertContactTypeEnum("type").notNull(),
  target: text("target").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertAlertContactSchema = createInsertSchema(
  alertContactsTable,
).omit({ id: true, createdAt: true });

export type InsertAlertContact = z.infer<typeof insertAlertContactSchema>;
export type AlertContact = typeof alertContactsTable.$inferSelect;
