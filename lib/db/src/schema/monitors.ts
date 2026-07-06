import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  real,
  jsonb,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const monitorTypeEnum = pgEnum("monitor_type", [
  "https",
  "tcp",
  "icmp",
  "udp",
  "smtp",
  "imap",
]);

export const monitorStatusEnum = pgEnum("monitor_status", [
  "up",
  "down",
  "paused",
  "pending",
]);

export const monitorsTable = pgTable("monitors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: monitorTypeEnum("type").notNull(),
  target: text("target").notNull(),
  port: integer("port"),
  intervalSeconds: integer("interval_seconds").notNull().default(60),
  timeoutMs: integer("timeout_ms").notNull().default(5000),
  status: monitorStatusEnum("status").notNull().default("pending"),
  uptimePercentage: real("uptime_percentage").notNull().default(100),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  lastResponseTimeMs: integer("last_response_time_ms"),
  config: jsonb("config").$type<{
    expectedStatusCode?: number | null;
    keyword?: string | null;
    followRedirects?: boolean | null;
    smtpHelo?: string | null;
    tlsEnabled?: boolean | null;
  }>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertMonitorSchema = createInsertSchema(monitorsTable).omit({
  id: true,
  createdAt: true,
  status: true,
  uptimePercentage: true,
  lastCheckedAt: true,
  lastResponseTimeMs: true,
});

export type InsertMonitor = z.infer<typeof insertMonitorSchema>;
export type Monitor = typeof monitorsTable.$inferSelect;
